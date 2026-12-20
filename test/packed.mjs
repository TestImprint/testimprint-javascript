// Run from npm so the consumer uses the same npm CLI on Windows and Unix.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const npm = process.env.npm_execpath;
assert.ok(npm, "Run npm run test:packed from the checkout.");
const dir = mkdtempSync(join(tmpdir(), "testimprint-consumer-"));
const run = (args, cwd = dir) => execFileSync(process.execPath, args, { cwd, encoding: "utf8" }).trim();
const manifest = path => JSON.parse(readFileSync(path, "utf8"));
try {
  const packs = JSON.parse(run([npm, "pack", "--workspaces", "--ignore-scripts",
    "--json", "--pack-destination", dir], process.cwd()));
  assert.deepEqual(packs.map(p => p.name).sort(),
    ["@testimprint-dev/cli", "@testimprint-dev/sdk", "testimprint-playwright"]);
  for (const archive of packs) {
    assert.equal(archive.version, manifest("package.json").version, archive.name + " version mismatch");
    const files = archive.files.map(f => f.path);
    for (const required of ["LICENSE", "README.md", "package.json", "dist/index.js"]) {
      assert.ok(files.includes(required), archive.name + " missing " + required);
    }
    assert.ok(files.every(f => /^(?:LICENSE|README\.md|package\.json|dist\/[^/]+)$/.test(f)));
  }
  writeFileSync(join(dir, "package.json"), JSON.stringify({ private: true, type: "module" }));
  const pw = manifest("node_modules/@playwright/test/package.json").version;
  const types = manifest("node_modules/@types/node/package.json").version;
  run([npm, "install", "--no-audit", "--no-fund", "--ignore-scripts", "--no-save",
    "@playwright/test@" + pw, "@types/node@" + types, ...packs.map(p => "./" + p.filename)]);
  const cli = packs.find(p => p.name === "@testimprint-dev/cli");
  assert.equal(run(["node_modules/@testimprint-dev/cli/dist/index.js", "--version"]), cli.version);
  run(["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import { createRequire } from "node:module";
    import { TestImprintClient } from "@testimprint-dev/sdk";
    import Reporter from "testimprint-playwright";
    const require = createRequire(import.meta.url);
    assert.equal(typeof require("@testimprint-dev/sdk").TestImprintClient, "function");
    assert.equal(typeof require("@testimprint-dev/sdk/webhooks").parseWebhookEvent, "function");
    assert.equal(typeof Reporter, "function");
    assert.equal(typeof require("testimprint-playwright").default, "function");
    const report = ${JSON.stringify(manifest("test/fixtures/checkout-retry.json"))};
    let uploads = 0;
    const api = new TestImprintClient({
      apiUrl: "https://example.test", apiKey: "fixture",
      fetch: async (url, init) => {
        assert.equal(new URL(url).pathname, "/api/import");
        assert.deepEqual(JSON.parse(init.body), report);
        return Response.json({
          imported: 2, duplicate: uploads++ > 0, reportId: report.reportId,
          runs: [{ id: "first" }, { id: "second" }],
        });
      }
    });
    assert.equal((await api.imports.send(report)).duplicate, false);
    assert.equal((await api.imports.send(report)).duplicate, true);
  `]);
  writeFileSync(join(dir, "consumer.mts"), `
    import { TestImprintClient, type ImportPayload, type ImportResult } from "@testimprint-dev/sdk";
    import { parseWebhookEvent } from "@testimprint-dev/sdk/webhooks";
    import type { TestImprintReporterOptions } from "testimprint-playwright";
    const report: ImportPayload = ${JSON.stringify(manifest("test/fixtures/checkout-retry.json"))};
    const preview: TestImprintReporterOptions = { debug: true, reportId: report.reportId };
    const upload = (client: TestImprintClient): Promise<ImportResult> => client.imports.send(report);
  `);
  writeFileSync(join(dir, "consumer.cts"), `
    import SDK = require("@testimprint-dev/sdk");
    import hooks = require("@testimprint-dev/sdk/webhooks");
    import reporter = require("testimprint-playwright");
    const client: SDK.TestImprintClient = SDK.createClient();
    const parse = hooks.parseWebhookEvent;
    const options: reporter.TestImprintReporterOptions = { debug: true };
    const preview = new reporter.default(options);
  `);
  run([resolve("node_modules/typescript/bin/tsc"), "--noEmit", "--strict", "--module",
    "nodenext", "--target", "es2022", "consumer.mts", "consumer.cts"]);
  // Optional output directory preserves the exact bytes installed by this consumer.
  if (process.argv[2]) {
    for (const { filename } of packs) {
      writeFileSync(join(process.argv[2], filename), readFileSync(join(dir, filename)), { flag: "wx" });
    }
  }
  console.log("Packed CLI, SDK, webhook exports, reporter and TypeScript declarations verified.");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
