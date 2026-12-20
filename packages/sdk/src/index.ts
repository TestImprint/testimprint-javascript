/**
 * @testimprint-dev/sdk — Official TypeScript SDK for the TestImprint REST API.
 *
 * Quickstart:
 * ```ts
 * import { TestImprintClient } from "@testimprint-dev/sdk";
 *
 * const client = new TestImprintClient({ apiKey: process.env.TESTIMPRINT_API_KEY });
 * const me = await client.auth.whoami();
 * const flows = await client.flows.list();
 * ```
 *
 * Webhook verification lives in a sub-export:
 * ```ts
 * import { parseWebhookEvent } from "@testimprint-dev/sdk/webhooks";
 * ```
 */

export { TestImprintClient, createClient, type TestImprintClientOptions } from "./client.js";
export { TestImprintError } from "./error.js";
export * from "./types.js";
export type { ImportResult } from "./resources/imports.js";
export type { RunListFilters } from "./resources/runs.js";
