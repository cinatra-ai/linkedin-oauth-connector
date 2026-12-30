// A save of the LinkedIn app keeps the settings beside it as they are stored at
// that moment. The guard and the settings accessor are the real ones of the SDK.

import {
  _resetExtensionActionGuardForTests,
  _resetExtensionConnectorConfigStoreForTests,
  setExtensionActionGuard,
  setExtensionConnectorConfigStore,
} from "@cinatra-ai/sdk-extensions";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveLinkedInOAuthConnectionAction } from "../actions";
import { registerLinkedInOAuthConnector } from "../deps";
import { register } from "../register";

type Row = Record<string, unknown>;

const OLDER = { clientId: "made-up-older", clientSecret: "made-up-older" };
const NEWER = {
  clientId: "made-up-newer",
  clientSecret: "made-up-newer",
  redirectUri: "https://newer.example/callback",
  loggingEnabled: true,
  accounts: [{ id: "acc-1" }, { id: "acc-2" }],
};

let stored: Row;
const keys: string[] = [];
const update = (key: string, change: (now: Row) => Row) => {
  keys.push(key);
  // The host may run a change again when the row changed meanwhile.
  change({ ...OLDER });
  stored = change(structuredClone(stored));
};
const resolveProviders = vi.fn((id: string) =>
  id === "@cinatra-ai/host:connector-config" ? [{ packageName: "@cinatra-ai/host", impl: service }] : [],
);
let service: Row;

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) data.set(name, value);
  return data;
}

beforeEach(() => {
  stored = structuredClone(NEWER);
  keys.length = 0;
  service = { update };
  resolveProviders.mockClear();
  setExtensionActionGuard(async () => undefined);
  setExtensionConnectorConfigStore({
    // What this process read earlier; a change works on what is stored.
    get: <T,>() => ({ ...OLDER }) as T,
    set: (_packageId, _key, value) => void (stored = value as Row),
    delete: () => undefined,
  });
  register({ capabilities: { resolveProviders } } as never);
});
afterEach(() => {
  _resetExtensionActionGuardForTests();
  _resetExtensionConnectorConfigStoreForTests();
  registerLinkedInOAuthConnector(undefined);
});

describe("saving the LinkedIn app", () => {
  it("keeps the accounts, the log switch and the address as they are stored", async () => {
    await saveLinkedInOAuthConnectionAction(form({ clientId: "made-up-id", clientSecret: "made-up" }));
    expect(stored).toEqual({ ...NEWER, clientId: "made-up-id", clientSecret: "made-up", organizationPosting: false });
    expect(keys).toEqual(["linkedin"]);
  });

  it("keeps the client id and secret as they are stored when both are left blank", async () => {
    await saveLinkedInOAuthConnectionAction(form({ clientId: "", clientSecret: " ", organizationPosting: "true" }));
    expect(stored).toEqual({ ...NEWER, organizationPosting: true });
  });

  it("fails and stores nothing when the host cannot change one setting", async () => {
    service = {};
    await expect(saveLinkedInOAuthConnectionAction(form({ clientId: "made-up-id" }))).rejects.toThrow("not saved");
    expect(stored).toEqual(NEWER);
  });

  it("fails and stores nothing when the connector is not active", async () => {
    registerLinkedInOAuthConnector(undefined);
    await expect(saveLinkedInOAuthConnectionAction(form({ clientId: "made-up-id" }))).rejects.toThrow("not active");
    expect(stored).toEqual(NEWER);
  });

  it("registering asks the host for nothing", () => {
    expect(resolveProviders).not.toHaveBeenCalled();
  });
});
