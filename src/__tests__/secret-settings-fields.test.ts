import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@cinatra-ai/sdk-extensions", () => ({ requireExtensionAction: vi.fn(async () => undefined) }));

import { saveLinkedInOAuthConnectionAction } from "../actions";
import { register } from "../register";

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
    let saved: unknown;
    const update = (key: string, change: (stored: Record<string, unknown>) => Record<string, unknown>) => {
      if (key === "linkedin") saved = change({});
    };
    register({ capabilities: { resolveProviders: () => [{ impl: { update } }] } } as never);
    const form = new FormData();
    form.set("clientId", "dummy-id");
    form.set("clientSecret", "dummy-secret");

    await saveLinkedInOAuthConnectionAction(form);

    expect(saved).toMatchObject({ clientSecret: "dummy-secret" });
  });
});
