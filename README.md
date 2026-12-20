# TestImprint for JavaScript

Upload test results from an existing CI job, run a saved test suite, or report Playwright retries as a single test with an attempt history.

| If you want to… | Start here |
| --- | --- |
| Send JUnit XML or TestImprint JSON from any test runner | [`@testimprint-dev/cli`](packages/cli) |
| Integrate a release gate into a Node.js service | [`@testimprint-dev/sdk`](packages/sdk) |
| Capture Playwright results, steps and retries | [`testimprint-playwright`](packages/testimprint-playwright) |

## Try the 1.0.0-rc.1 prerelease

This GitHub release candidate is available for evaluation. The current npm release stays unchanged. The proposed 1.x compatibility scope covers the documented CLI commands, flags and exit codes, the SDK’s public exports and the reporter’s configuration and report identity. Human-readable output, private files and optional server features may change. Cloud access remains invite-only.

Upgrading from 0.2.1 keeps your package names, key configuration, SDK imports and Playwright test IDs. Install the three tools independently. Your package manager will need an explicit upgrade across the major version boundary. The [1.0.0-rc.1 upgrade notes](CHANGELOG.md) explain the stricter release checks and how to verify the build before adopting it.

## Install the current npm version

Choose the package you need. To evaluate the prerelease, use the archives below. Use Node.js 22 or later. Install the reporter in a project that already uses Playwright Test.

```sh
npm install --save-dev @testimprint-dev/cli
npm install @testimprint-dev/sdk
npm install --save-dev testimprint-playwright
```

[CLI on npm](https://www.npmjs.com/package/@testimprint-dev/cli) · [SDK on npm](https://www.npmjs.com/package/@testimprint-dev/sdk) · [Playwright reporter on npm](https://www.npmjs.com/package/testimprint-playwright)

The CLI and SDK use the `@testimprint-dev` scope. The `@testimprint` scope on the npm registry is unaffiliated with TestImprint. If you used the original GitHub archives, update your SDK imports to `@testimprint-dev/sdk` when upgrading. The `testimprint` command and `testimprint-playwright` package name stay the same.

## Install the 1.0.0-rc.1 archives

Download the archives and `SHA256SUMS` from the [v1.0.0-rc.1 GitHub prerelease](https://github.com/TestImprint/testimprint-javascript/releases/tag/v1.0.0-rc.1). Verify their SHA-256 checksums before installing them in a test project. To try a source build, follow the development instructions below.

```sh
npm install --save-dev ./testimprint-dev-cli-1.0.0-rc.1.tgz
npm install ./testimprint-dev-sdk-1.0.0-rc.1.tgz
npm install --save-dev ./testimprint-playwright-1.0.0-rc.1.tgz
```

When the CLI is installed in your project, run `npx testimprint --help`.

## Try it locally

Build from source with Node.js 22.18+ on the 22.x line, 24.11+ on the 24.x line, or 26+, and npm. These checks run against fixtures and loopback servers. They do not need a TestImprint account, a browser download or a production API key.

```sh
npm ci
npm run check
node packages/cli/dist/index.js --help
```

Already have a Playwright project? [Preview a report locally](packages/testimprint-playwright#start-locally) without uploading anything.

## Send your first report

1. Choose a TestImprint workspace. [TestImprint Cloud](https://app.testimprint.com) requires beta access. A compatible self-hosted server works too.
2. Ask your workspace owner for an API key in **Settings → API Keys**. Uploads require the `run` scope and a member who can run tests and edit flows. Add `read` for account details, result inspection and polling.
3. Set `TESTIMPRINT_API_URL` to the server origin, such as `https://app.testimprint.com`. Store `TESTIMPRINT_API_KEY` in your CI secret store. Keep credentials out of version control and browser code.
4. Run the CLI against a JUnit XML report from your test runner.

```sh
npx testimprint import junit.xml --report-id checkout-build-42
```

Keep the report ID when retrying an upload. Change it for each new execution and include a shard or matrix identifier where applicable. A reused ID with different results returns HTTP 409.

## Compatibility

| Tool | Runtime | TestImprint Cloud private beta | Self-hosted |
| --- | --- | --- | --- |
| CLI | Node.js 22 or 24 | Import, inspect and dispatch with an approved workspace and matching permissions | Same commands against your configured origin |
| SDK | Node.js 22 or 24, ESM or CommonJS | Projects, environments, tests, suites, imports and run verdicts | Also verify signed webhooks on the server |
| Playwright reporter | Node.js 22 or 24 with Playwright Test | Local preview or authenticated upload | Local preview or upload to a configured server |

Use a server that supports the report import API and quality verdicts. When reporting a problem, include the package version and your server version or Cloud deployment type. Check the [support policy](https://github.com/TestImprint/.github/blob/main/SUPPORT.md) before sharing an example.

## Package boundaries

The client exposes projects, environments, test flows, suites, runs and reports. Workspace permissions and deployment settings determine which requests the server accepts. The webhook verification helper is for self-hosted integrations. Cloud users do not need it for report uploads.

## Development

Each package has a separate public npm manifest and license. The repository root is private to npm. Run `npm run check` to type-check all packages, build them, run the tests and inspect the files each npm archive will include. The CI workflow exercises Node.js 22 and 24 on Linux, macOS and Windows.

The release source for the CLI, SDK and reporter is this repository. The SDK uses a small public contract in [types.ts](packages/sdk/src/types.ts). Run `npm ci` followed by `npm run build --workspace @testimprint-dev/sdk` to produce ESM and CommonJS declarations in `packages/sdk/dist`. No separate application checkout or private API schema is required.

After building, `npm run test:packed` installs the three archives in a temporary project, compiles a typed consumer and exercises the published entry points. To save those exact verified archives, create an empty directory and run `npm run test:packed -- /path/to/that/directory`. This command never publishes to a registry. The [synthetic checkout fixture](test/fixtures/checkout-retry.json) contains a retry of one test within one report. A retry of the same upload reuses the report ID. A new execution or shard must supply a fresh ID.

Please include the package version, Node.js version and a minimal synthetic reproduction when [reporting a bug](https://github.com/TestImprint/testimprint-javascript/issues). Remove credentials, customer data and private test output before sharing examples.

[MIT license](LICENSE) · [TestImprint](https://testimprint.com)
