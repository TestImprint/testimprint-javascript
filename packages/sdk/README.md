# @testimprint-dev/sdk

A typed Node.js client for TestImprint. Import existing results, dispatch saved tests and check release readiness. The package provides ESM and CommonJS entry points and has no runtime dependencies. Use Node.js 22 or later.

Download the [1.0.0-rc.1 release candidate](https://github.com/TestImprint/testimprint-javascript/releases/tag/v1.0.0-rc.1) and check its archive against `SHA256SUMS` before installing it.

```sh
# Current npm release
npm install @testimprint-dev/sdk

# To try the GitHub prerelease instead, install its verified local archive
npm install ./testimprint-dev-sdk-1.0.0-rc.1.tgz
```

## Submit JUnit XML

Set `TESTIMPRINT_API_URL` to your server origin. Use `https://app.testimprint.com` for the invite-only Cloud beta. The local default is `http://localhost:3001`. Set `TESTIMPRINT_API_KEY` in the environment of your trusted service or CI job. Never put a bearer token in client-side JavaScript.

```ts
import { readFile } from "node:fs/promises";
import { TestImprintClient } from "@testimprint-dev/sdk";

const client = new TestImprintClient();
const xml = await readFile("junit.xml", "utf8");
const report = await client.imports.junit(xml, {
  reportId: "checkout-run-42",
  suiteName: "Checkout"
});
console.log(report.imported, report.duplicate, report.runs);
```

Use the same report ID to retry an upload. Choose a fresh ID for a new execution. For parallel jobs include the matrix or shard identifier. Use `client.imports.send` for TestImprint JSON.

```ts
await client.imports.send({
  framework: "custom",
  reportId: "cart-42",
  results: [{ testId: "cart.empty", title: "Cart starts empty", status: "passed" }]
});
```

## Wait for a release verdict

Use a key with `read` and `run` scopes, plus the relevant workspace permissions. The execution location must support the selected test.

```ts
const env = await client.environments.findByName("staging");
const launch = await client.suites.dispatch("SUITE_ID", { environmentId: env.id });
if (!launch.runs.length) throw new Error("Suite did not launch any runs.");
for (const run of launch.runs) {
  const final = await client.runs.waitFor(run.id, { timeoutMs: 600_000 });
  console.log(run.id, final.qualityVerdict.status, final.qualityVerdict.reasons);
  if (final.qualityVerdict.status !== "passed") process.exitCode = 1;
}
```

In 1.0.0-rc.1, the SDK rejects missing or inconsistent import receipts, empty or duplicate suite dispatches and malformed quality verdicts. Pass positive integer milliseconds to `runs.waitFor` for `timeoutMs` and `pollIntervalMs`. A shorter request timeout still applies. Setting the client timeout to zero disables the general request timeout while preserving the deadline for a release check.

The terminal quality verdict accounts for retries and outstanding reviews. A single attempt’s status may differ. Set `timeoutMs` on the client for individual HTTP requests. The default request timeout is 30 seconds. A `TestImprintError` carries the HTTP status and parsed response body. Transport errors use status 0.

## Resources

| Namespace | Common calls |
| --- | --- |
| `auth` | `whoami()` |
| `projects` | `list()`, `create()`, `move()` |
| `flows` and `suites` | `list()`, `get()`, `dispatch()` |
| `environments` | `list()`, `findByName()`, `listVariables()` |
| `runs` | `get()`, `waitFor()`, `listArtifacts()` |
| `imports` | `junit()`, `send()` |
| `reports` | `listImports()`, `batches()`, `runJUnit()`, `suiteJUnit()` |

For self-hosted webhook receivers, import `parseWebhookEvent` from `@testimprint-dev/sdk/webhooks`. Pass the original request bytes as `rawBody`, the `x-testimprint-signature` header as `signature`, and the configured webhook `secret`. Webhook delivery is unavailable in the Cloud private beta.

[JavaScript packages](https://github.com/TestImprint/testimprint-javascript) · MIT
