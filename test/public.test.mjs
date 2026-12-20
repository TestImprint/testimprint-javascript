import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { TestImprintClient, createClient, TestImprintError } from "@testimprint-dev/sdk";
import { verifyWebhookSignature } from "@testimprint-dev/sdk/webhooks";

const token = "fixture-only";
const xml = '<testsuite name="cart" tests="1"><testcase name="checkout"/></testsuite>';
const result = {
  imported: 1,
  framework: "junit",
  suiteId: null,
  reportId: "build-1",
  runs: [{ id: "r1", flowId: "f1", title: "checkout", status: "passed" }],
};

// All requests stay on loopback or use an injected fetch implementation.
async function fixture(t, responses = {}) {
  const calls = [];
  const server = createServer(async (req, res) => {
    let payload = "";
    for await (const chunk of req) payload += chunk;
    calls.push({ method: req.method, url: req.url, auth: req.headers.authorization, payload });
    res.setHeader("Content-Type", "application/json");
    if (req.headers.authorization !== "Bearer " + token) {
      res.writeHead(401).end(JSON.stringify({ error: "Unauthorized" }));
    } else if (Object.hasOwn(responses, req.url)) {
      res.end(JSON.stringify(responses[req.url]));
    } else if (req.url === "/api/auth/whoami") {
      res.end(JSON.stringify({ user: { email: "demo@example.test" }, workspace: { name: "Demo" } }));
    } else if (req.url === "/api/import") {
      res.end(
        JSON.stringify({ ...result, duplicate: calls.filter((call) => call.url === req.url).length > 1 }),
      );
    } else if (req.url === "/api/reports/runs/r1/junit") {
      res.setHeader("Content-Type", "application/xml");
      res.end(xml);
    } else {
      res.writeHead(404).end(JSON.stringify({ error: "Unknown path" }));
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const apiUrl = "http://127.0.0.1:" + server.address().port;
  const home = await mkdtemp(join(tmpdir(), "testimprint-cli-"));
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    await rm(home, { recursive: true, force: true });
  });
  return { apiUrl, calls, home };
}

const cliPath = fileURLToPath(new URL("../packages/cli/dist/index.js", import.meta.url));

async function cli({ apiUrl, home }, args, input = "", key = token) {
  const env = { ...process.env };
  delete env.TESTIMPRINT_PROJECT;
  const child = spawn(process.execPath, [cliPath, ...args], {
    cwd: home,
    env: {
      ...env,
      HOME: home,
      USERPROFILE: home,
      TESTIMPRINT_API_URL: apiUrl,
      TESTIMPRINT_API_KEY: key,
      NO_COLOR: "1",
    },
  });
  let out = "",
    err = "";
  child.stdout.on("data", (data) => {
    out += data;
  });
  child.stderr.on("data", (data) => {
    err += data;
  });
  child.stdin.end(input);
  const [code] = await once(child, "close");
  assert.ok(!out.includes(token) && !err.includes(token));
  return { code, out, err };
}

test("SDK resolves ESM, CommonJS and webhook entry points", () => {
  const require = createRequire(import.meta.url);
  assert.equal(typeof require("@testimprint-dev/sdk").TestImprintClient, "function");
  assert.equal(typeof require("@testimprint-dev/sdk/webhooks").parseWebhookEvent, "function");
  assert.equal(verifyWebhookSignature({ rawBody: "{}", signature: "", secret: "" }), false);
});

test("SDK preserves XML, report identity and typed HTTP errors", async (t) => {
  const { apiUrl, calls } = await fixture(t);
  const client = new TestImprintClient({ apiUrl: apiUrl + "/", apiKey: token });
  assert.equal((await client.auth.whoami()).workspace.name, "Demo");
  assert.equal((await client.imports.junit(xml, { reportId: "build-1" })).duplicate, false);
  assert.deepEqual(JSON.parse(calls[1].payload), { format: "junit", xml, reportId: "build-1" });
  assert.equal((await client.imports.junit(xml, { reportId: "build-1" })).duplicate, true);
  assert.equal(await client.reports.runJUnit("r1"), xml);
  await assert.rejects(
    createClient({ apiUrl, apiKey: "invalid" }).auth.whoami(),
    (error) => error instanceof TestImprintError && error.status === 401,
  );
  await assert.rejects(client.request("GET", "https://example.invalid/"), /API path/);
  assert.equal(calls.length, 5);
});

test("SDK waits for a terminal verdict even when the first attempt failed", async () => {
  const seen = [];
  const client = createClient({
    apiUrl: "https://example.test",
    apiKey: token,
    fetch: async (url) => {
      assert.equal(url, "https://example.test/api/runs/first");
      const terminal = seen.length === 1;
      return Response.json({
        id: "first",
        status: "failed",
        qualityVerdict: {
          status: terminal ? "passed" : "pending",
          terminal,
          attempts: terminal ? 2 : 1,
          reasons: terminal ? [] : ["execution_pending"],
        },
      });
    },
  });
  const final = await client.runs.waitFor("first", {
    pollIntervalMs: 1,
    onUpdate: (run) => seen.push(run.qualityVerdict.status),
  });
  assert.deepEqual(seen, ["pending", "passed"]);
  assert.equal(final.qualityVerdict.attempts, 2);
});

test("CLI uploads from stdin and exports JUnit without log prefixes", async (t) => {
  const host = await fixture(t);
  const argv = ["import", "-", "--report-id", "build-1", "--framework", "junit"];
  const first = await cli(host, argv, xml);
  assert.equal(first.code, 0, first.err);
  assert.match(first.out, /Imported 1/);
  assert.deepEqual(JSON.parse(host.calls[0].payload), {
    format: "junit",
    framework: "junit",
    xml,
    reportId: "build-1",
  });
  assert.match((await cli(host, argv, xml)).out, /Already imported/);
  assert.equal((await cli(host, ["reports", "export", "--run", "r1"])).out, xml);
  assert.equal((await cli(host, ["import", "-"], "[]")).code, 1);
  assert.equal((await cli(host, ["whoami"], "", "invalid")).code, 1);
});

test("CLI login scopes stored credentials to the original server", async (t) => {
  const host = await fixture(t);
  assert.equal((await cli(host, ["login"])).code, 0);
  const path = join(host.home, ".testimprint", "config.json");
  if (process.platform !== "win32") assert.equal((await stat(path)).mode & 0o777, 0o600);
  assert.equal((await cli(host, ["whoami"], "", "")).code, 0);
  const other = await fixture(t);
  assert.equal((await cli(host, ["whoami", "--api", other.apiUrl], "", "")).code, 1);
  assert.equal(other.calls.length, 0);
  assert.equal((await cli(host, ["logout"], "", "")).code, 0);
  assert.equal((await cli(host, ["whoami"], "", "")).code, 1);
});

const passed = {
  id: "r1",
  status: "passed",
  qualityVerdict: {
    status: "passed",
    terminal: true,
    attempts: 1,
    reasons: [],
  },
};
const launch = { suiteId: "s1", runs: [{ id: "r1", flowId: "f1" }] };

test("CLI and SDK reject unconfirmed, duplicate and mismatched suite runs", async (t) => {
  const responses = { "/api/runs/r1": passed };
  const host = await fixture(t, responses);
  const client = createClient({ apiUrl: host.apiUrl, apiKey: token });
  const targetUrl = "https://example.test";
  const args = ["suites", "run", "s1", "--url", targetUrl, "--wait"];
  for (const malformed of [
    { ...launch, runs: [] },
    { ...launch, runs: [{ id: " " }] },
    { ...launch, runs: [...launch.runs, ...launch.runs] },
    { ...launch, suiteId: "other" },
  ]) {
    responses["/api/suites/s1/run"] = malformed;
    await assert.rejects(client.suites.dispatch("s1", { targetUrl }), /Suite dispatch/);
    assert.equal((await cli(host, args)).code, 1);
  }
  assert.ok(host.calls.every((call) => call.url === "/api/suites/s1/run"));
  responses["/api/flows/f1/run"] = { id: "", status: "pending" };
  await assert.rejects(client.flows.dispatch("f1", { targetUrl }), /Flow dispatch/);
  assert.equal((await cli(host, ["flows", "run", "f1", "--url", targetUrl])).code, 1);
  responses["/api/suites/s1/run"] = launch;
  assert.deepEqual(await client.suites.dispatch("s1", { targetUrl }), launch);
  assert.equal((await cli(host, args)).code, 0);
  responses["/api/runs/r1"] = {
    ...passed,
    qualityVerdict: {
      ...passed.qualityVerdict,
      status: "failed",
      reasons: ["execution_failed"],
    },
  };
  assert.equal((await cli(host, args)).code, 1);
});

test("a passing attempt with an invalid or mismatched verdict cannot pass CI", async (t) => {
  const responses = {};
  const host = await fixture(t, responses);
  const client = createClient({ apiUrl: host.apiUrl, apiKey: token });
  for (const malformed of [
    { ...passed, id: "other" },
    { ...passed, qualityVerdict: { ...passed.qualityVerdict, terminal: "false" } },
    { ...passed, qualityVerdict: { ...passed.qualityVerdict, status: "pending" } },
    { ...passed, qualityVerdict: { ...passed.qualityVerdict, attempts: 0 } },
  ]) {
    responses["/api/runs/r1"] = malformed;
    await assert.rejects(client.runs.waitFor("r1"), /Invalid quality verdict/);
    assert.equal((await cli(host, ["runs", "watch", "r1", "--timeout", "1"])).code, 1);
  }
});

test("invalid CLI deadlines are rejected before dispatch and SDK rejects late verdicts", async (t) => {
  const host = await fixture(t);
  for (const timeout of ["0", "1.5", "2s", "Infinity"]) {
    const attempt = await cli(host, [
      "flows",
      "run",
      "f1",
      "--url",
      "https://example.test",
      "--wait",
      "--timeout",
      timeout,
    ]);
    assert.equal(attempt.code, 1);
    assert.match(attempt.err, /--timeout/);
  }
  assert.equal(host.calls.length, 0);
  let polls = 0;
  const client = createClient({
    apiUrl: "https://example.test",
    timeoutMs: 0,
    fetch: async (_url, init) => {
      polls++;
      // This injected transport deliberately ignores aborts.
      await new Promise((resolve) => setTimeout(resolve, 50));
      assert.equal(init.signal.aborted, true);
      return Response.json(passed);
    },
  });
  await assert.rejects(client.runs.waitFor("r1", { timeoutMs: NaN }), /Timeout/);
  await assert.rejects(client.runs.waitFor("r1", { pollIntervalMs: 0 }), /Poll interval/);
  await assert.rejects(client.runs.waitFor("r1", { timeoutMs: 10 }), /Timed out waiting/);
  assert.equal(polls, 1);
});

test("CLI and SDK reject incomplete or mismatched import receipts", async (t) => {
  const responses = {};
  const host = await fixture(t, responses);
  const client = createClient({ apiUrl: host.apiUrl, apiKey: token });
  const payload = { reportId: result.reportId, results: [{ title: "a", status: "passed" }] };
  for (const malformed of [
    { ...result, reportId: "another-report" },
    { ...result, imported: 2, runs: [...result.runs, { id: "r2" }] },
    { ...result, runs: [] },
    { ...result, duplicate: "false" },
  ]) {
    responses["/api/import"] = malformed;
    await assert.rejects(client.imports.send(payload), /Import receipt/);
    const attempt = await cli(host, ["import", "-"], JSON.stringify(payload));
    assert.equal(attempt.code, 1);
    assert.doesNotMatch(attempt.out, /Imported/);
  }
});
