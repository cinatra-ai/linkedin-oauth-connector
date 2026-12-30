// The server entry of the LinkedIn OAuth connector.
//
// Nothing is read while it registers. The settings service of the host is looked
// up when a save needs it, so the order of activation is free. SDK imports are
// types only: the values of the host's SDK are not available to a server entry.

import type { ExtensionHostContext } from "@cinatra-ai/sdk-extensions";
import { registerLinkedInOAuthConnector, type StoredSettings } from "./deps";

// The settings row that the LinkedIn connector and this connector share.
const LINKEDIN_CONFIG_KEY = "linkedin";

type SettingsService = {
  update?(connectorId: string, change: (stored: StoredSettings) => StoredSettings): void;
};

export function register(ctx: ExtensionHostContext): void {
  registerLinkedInOAuthConnector({
    changeSettings: (change) => {
      const provider = ctx.capabilities.resolveProviders("@cinatra-ai/host:connector-config")[0];
      const service = provider?.impl as SettingsService | undefined;
      if (typeof service?.update !== "function") {
        throw new Error(
          "The LinkedIn settings were not saved: this version of Cinatra cannot change one setting. Update Cinatra.",
        );
      }
      service.update(LINKEDIN_CONFIG_KEY, change);
    },
  });
}
