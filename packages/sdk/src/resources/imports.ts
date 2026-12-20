import { validReceipt } from "../../../../shared/verification.js";
import { TestImprintError } from "../error.js";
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
    return this.send({ ...options, format: "junit", xml });
  }

  /** Submit TestImprint JSON or a JUnit payload, including an optional report ID. */
  async send(payload: ImportPayload): Promise<ImportResult> {
    const receipt = await this.client.request<ImportResult>("POST", "/api/import", { body: payload });
    const count = payload.format === "junit" ? undefined : payload.results.length;
    if (!validReceipt(receipt, payload.reportId, count))
      throw new TestImprintError(
        0,
        "Import receipt was incomplete or inconsistent. Check the report in TestImprint.",
      );
    return receipt;
  }
}
