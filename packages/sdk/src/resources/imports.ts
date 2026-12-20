import type { TestImprintClient } from "../client.js";
import type { ImportPayload, ImportOptions } from "../types.js";

export type ImportResult = {
  placement?: import("../types.js").ReportPlacement;
  imported: number;
  importId?: string;
  reportId?: string;
  batchId?: string;
  duplicate?: boolean;
  framework: string;
  suiteId: string | null;
  runs: { id: string; flowId: string; status: string; title: string }[];
};

export class ImportsResource {
  constructor(private client: TestImprintClient) {}

  /** Submit a JUnit XML document from an existing test job. */
  junit(xml: string, options: ImportOptions = {}): Promise<ImportResult> {
    return this.client.request("POST", "/api/import", {
      body: { ...options, format: "junit", xml },
    });
  }

  /** Submit TestImprint JSON or a JUnit payload, including an optional report ID. */
  send(payload: ImportPayload): Promise<ImportResult> {
    return this.client.request("POST", "/api/import", { body: payload });
  }
}
