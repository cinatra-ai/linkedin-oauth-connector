import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => new Map<string, unknown>());

vi.mock("@cinatra-ai/sdk-extensions", () => ({
  requireExtensionAction: vi.fn(async () => undefined),
  getExtensionConnectorConfig: vi.fn(
    <T,>(_pkg: string, key: string, fallback: T): T =>
      store.has(key) ? (store.get(key) as T) : fallback,
  ),
  setExtensionConnectorConfig: vi.fn((_pkg: string, key: string, value: unknown) => {
    store.set(key, value);
  }),
}));

import { saveLinkedInOAuthConnectionAction } from "../actions";

describe("cinatra.secretSettingsFields", () => {
  // red-first-expect: The manifest declares only clientSecret in the linkedin settings row
  it("declares the exact secret settings fields", () => {
    const manifest = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
    expect(
      manifest.cinatra.secretSettingsFields,
      "The manifest declares only clientSecret in the linkedin settings row",
    ).toStrictEqual({ linkedin: ["clientSecret"] });
  });

  it("saves clientSecret at the top level of the linkedin settings row", async () => {
    store.clear();
    const form = new FormData();
    form.set("clientId", "dummy-id");
    form.set("clientSecret", "dummy-secret");

    await saveLinkedInOAuthConnectionAction(form);

    expect(store.get("linkedin")).toMatchObject({ clientSecret: "dummy-secret" });
  });
});
