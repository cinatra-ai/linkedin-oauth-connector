/**
 * Security proof, by behaviour: saving the LinkedIn app credentials runs behind
 * the host's manage guard.
 *
 * This is a server action: the setup form calls the export of `../actions`
 * directly, so the export is what the test calls. The guard and the credential
 * store are the REAL accessors of the extension SDK with a recording host bound
 * to their slots, so a local function of the same name does not satisfy the
 * proof:
 *   - the guard denies: the action rejects with the guard's error and the guard
 *     call is the only recorded call (so the guard also comes first and is
 *     awaited);
 *   - no guard is bound: the action rejects and nothing is called;
 *   - the guard allows: it was asked for "manage" on this package, once and
 *     first, and the write IS reached (so the two denials prove something).
 *
 * Where it runs: this repository's own CI skips its tests (it declares host
 * packages as optional peers), and the host's extension suites run them at the
 * commit the host pins.
 */
import {
  _resetExtensionActionGuardForTests,
  _resetExtensionConnectorConfigStoreForTests,
  setExtensionActionGuard,
  setExtensionConnectorConfigStore,
} from "@cinatra-ai/sdk-extensions";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { saveLinkedInOAuthConnectionAction } from "../actions";
import { registerLinkedInOAuthConnector } from "../deps";
import { register } from "../register";

const PACKAGE_NAME = "@cinatra-ai/linkedin-oauth-connector";
const DENIED = "denied by the host guard";

/** Every call on a host port, in order. */
const calls: Array<{ port: string; args: unknown[] }> = [];

function bindGuard(answer: "allows" | "denies") {
  setExtensionActionGuard(async (...args) => {
    calls.push({ port: "guard", args });
    // Settles on a later tick, so an action that does not await it goes on.
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (answer === "denies") throw new Error(DENIED);
  });
}

function credentials(): FormData {
  const formData = new FormData();
  formData.set("clientId", "id");
  formData.set("clientSecret", "secret");
  return formData;
}

beforeEach(() => {
  calls.length = 0;
  _resetExtensionActionGuardForTests();
  setExtensionConnectorConfigStore({
    get: (packageId, key, fallback) => {
      calls.push({ port: "store.get", args: [packageId, key] });
      return fallback;
    },
    set: (...args) => void calls.push({ port: "store.set", args }),
    delete: (...args) => void calls.push({ port: "store.delete", args }),
  });
  // Recorded with the row the change makes, so the tests see what is stored.
  const update = (key: string, change: (stored: Record<string, unknown>) => Record<string, unknown>) =>
    void calls.push({ port: "settings.update", args: [key, change({})] });
  // Asking the host for the service is recorded too: it also comes after the guard.
  const resolveProviders = (...args: unknown[]) => {
    calls.push({ port: "capabilities.resolveProviders", args });
    return [{ impl: { update } }];
  };
  register({ capabilities: { resolveProviders } } as never);
});

afterEach(() => {
  _resetExtensionActionGuardForTests();
  _resetExtensionConnectorConfigStoreForTests();
  registerLinkedInOAuthConnector(undefined);
});

describe("saveLinkedInOAuthConnectionAction runs behind the host's manage guard", () => {
  it("rejects with the guard's error and touches nothing when the guard denies", async () => {
    bindGuard("denies");
    await expect(saveLinkedInOAuthConnectionAction(credentials())).rejects.toThrow(DENIED);
    expect(calls).toEqual([{ port: "guard", args: [PACKAGE_NAME, "manage"] }]);
  });

  it("fails closed and touches nothing when the host bound no guard", async () => {
    await expect(saveLinkedInOAuthConnectionAction(credentials())).rejects.toThrow(/guard/);
    expect(calls).toEqual([]);
  });

  it("reaches the write once the guard allows manage on this package", async () => {
    bindGuard("allows");
    await saveLinkedInOAuthConnectionAction(credentials());
    expect(calls[0]).toEqual({ port: "guard", args: [PACKAGE_NAME, "manage"] });
    expect(calls.filter((call) => call.port === "guard")).toHaveLength(1);
    expect(calls).toContainEqual({
      port: "settings.update",
      args: [
        "linkedin",
        expect.objectContaining({ clientId: "id", clientSecret: "secret" }),
      ],
    });
  });
});
