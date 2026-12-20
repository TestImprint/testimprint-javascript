import type { TestImprintClient } from "../client.js";
import type { ActiveWorkspace } from "../types.js";

export class AuthResource {
  constructor(private client: TestImprintClient) {}

  /**
   * Resolve the user + active workspace for the configured credentials.
   * Works with either cookie sessions or Bearer API keys.
   */
  whoami(): Promise<{
    user: { id: string; email: string; name: string | null };
    workspace: ActiveWorkspace;
    scopes: string[];
  }> {
    return this.client.request("GET", "/api/auth/whoami");
  }
}
