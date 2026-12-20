# @testimprint-dev/cli

Import JUnit reports from existing test jobs, dispatch TestImprint suites and inspect the final release verdict. Requires Node.js 22 or later.

Download the [1.0.0-rc.1 release candidate](https://github.com/TestImprint/testimprint-javascript/releases/tag/v1.0.0-rc.1) and check its archive against `SHA256SUMS` before installing it.

```sh
# Current npm release
npm install --save-dev @testimprint-dev/cli

# To try the GitHub prerelease instead, install its verified local archive
npm install --save-dev ./testimprint-dev-cli-1.0.0-rc.1.tgz
npx testimprint --help
```

## Connect a workspace

Set `TESTIMPRINT_API_URL` to the origin of your server. Use `https://app.testimprint.com` for the invite-only Cloud beta. Local development defaults to `http://localhost:3001`. Remote servers require HTTPS.

For an interactive session, use an API key from **Settings → API Keys**. The CLI verifies the key before writing it to `~/.testimprint/config.json`. This file stores the key in plaintext with owner-only permissions on POSIX systems.

```sh
npx testimprint login --api https://app.testimprint.com
npx testimprint whoami
npx testimprint projects list
npx testimprint logout
```

In CI, inject `TESTIMPRINT_API_KEY` from your secret store and skip login. Use the `run` scope for uploads and dispatch, and `read` for listing, polling and exporting. Workspace permissions also apply. A saved key stays bound to its server origin. The `--api` flag overrides the URL from the environment or login file.

## Bring existing results

```sh
npx testimprint import junit.xml --report-id linux-checkout-42 --suite Checkout
npx testimprint import results.json --format json --project Storefront
npx testimprint reports list
```

Use `-` as the input file to read from stdin. XML is detected automatically. JSON must follow the TestImprint report format.

```json
{
  "framework": "custom",
  "reportId": "checkout-run-42",
  "results": [
    { "testId": "cart.empty", "title": "Cart starts empty", "status": "passed", "duration": 74 }
  ]
}
```

The input limit is 10 MiB and 1,000 tests per report. Use a different report ID for each new execution, including each matrix job or shard. Retry the same payload with the same ID to avoid duplicate results. The import command reports upload success independently of the tests' outcomes. Keep the original test runner’s exit status in CI.

## Run tests and export evidence

Replace the example IDs and environment with values from your workspace.

```sh
npx testimprint env list
npx testimprint flows list --project Storefront
npx testimprint suites list
npx testimprint suites run SUITE_ID --env staging --wait --timeout 600
npx testimprint runs status RUN_ID --json
npx testimprint reports export --run RUN_ID --output junit.xml
```

In 1.0.0-rc.1, `--timeout` takes a positive whole number of seconds. With `--wait`, the timeout covers all runs in a suite together, including retries. Empty or duplicate run lists, invalid quality verdicts and incomplete import receipts now exit nonzero. A failed verdict, timeout or request error exits nonzero. Use `npx testimprint reports batches SUITE_ID` to find a batch before exporting a complete suite. Use `npx testimprint COMMAND --help` for available flags.

[JavaScript packages](https://github.com/TestImprint/testimprint-javascript) · MIT
