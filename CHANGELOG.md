# JavaScript tools 1.0.0-rc.1

This GitHub prerelease covers the CLI, SDK and Playwright reporter. It does not change the TestImprint server version or grant Cloud access.

## Moving from 0.2.1

1. Keep the `@testimprint-dev/cli`, `@testimprint-dev/sdk` and `testimprint-playwright` names. Upgrade each package you use to 1.0.0-rc.1 and review the lockfile. Existing SDK imports, CLI credentials, server URLs and reporter configuration remain valid.
2. Use Node.js 22 or 24. Confirm `npx testimprint --version` prints `1.0.0-rc.1` if you installed the CLI. For the reporter, use `debug: true` on a small local suite before enabling uploads.
3. Test one known passing suite and one known failed suite on a test workspace. Check the process exit status as well as the TestImprint result. Confirm that an identical upload retry with the same report ID returns the original import.
4. Review any custom proxies or mocks against the checks below. To roll back, restore the previous dependency manifests and lockfile, then reinstall. No database migration is required for this client upgrade.

## Changes that can affect CI

- The CLI and SDK reject flow dispatches with missing run IDs. They reject a suite dispatch if the suite ID differs, no runs launch or a run ID is blank or repeated.
- Run polling checks the requested run ID, status, terminal flag, attempt count and reasons before accepting a verdict. A failed individual attempt can still lead to a passing verdict after a retry. An invalid or late verdict cannot pass the gate.
- CLI timeouts use whole seconds from 1 to 2,147,483. A suite shares one waiting period across all its runs. SDK polling accepts positive whole milliseconds up to 2,147,483,647 and bounds requests by the remaining wait time.
- Upload receipts must confirm the import count. When returned, the report ID must match the supplied ID. The CLI and SDK require a matching list of distinct runs. The reporter accepts a minimal count receipt and validates any included run list. Review the server import if confirmation fails. Reuse the report ID only for an identical upload.
- The reporter retains its existing default of logging reporting errors. Use `failOnError: true` in jobs that require successful reporting. The CLI import command continues to report upload success independently of the test outcomes.
