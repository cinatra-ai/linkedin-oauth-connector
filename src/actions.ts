"use server";

// LinkedIn OAuth (app credentials) server action — the admin half of the
// LinkedIn connector split (cinatra-ai/linkedin-connector#9). Relocated here
// from `@cinatra-ai/linkedin-connector` so the per-user connect package no
// longer owns the Client ID / secret form.
//
// Gated by the SDK's `requireExtensionAction(pkg, "manage")` as the FIRST
// executable statement (org_owner/org_admin/platform_admin, fail-closed).
//
// The save changes the settings row "linkedin", which the LinkedIn connector
// shares, as it is stored at that moment. `./register` binds that change to the
// host's settings service.

import { z } from "zod";
import { requireExtensionAction } from "@cinatra-ai/sdk-extensions";
import { getLinkedInOAuthDeps } from "./deps";

const PACKAGE_NAME = "@cinatra-ai/linkedin-oauth-connector";

const linkedinOAuthSchema = z.object({
  clientId: z.string().optional(),
  clientSecret: z.string().optional(),
  // A checkbox: a ticked box submits "true", an unticked box submits nothing.
  organizationPosting: z.string().optional(),
});

export async function saveLinkedInOAuthConnectionAction(formData: FormData) {
  await requireExtensionAction(PACKAGE_NAME, "manage");
  const parsed = linkedinOAuthSchema.parse({
    clientId: formData.get("clientId") ?? undefined,
    clientSecret: formData.get("clientSecret") ?? undefined,
    organizationPosting: formData.get("organizationPosting") ?? undefined,
  });

  const trimmedClientId = parsed.clientId?.trim();
  const trimmedClientSecret = parsed.clientSecret?.trim();

  // A blank input KEEPS the stored value (the "leave blank to keep the saved
  // value" contract — the clientId is pre-filled in the form, so a blank submit
  // means "unchanged", never "clear"). The secret is write-only and never
  // round-trips to the browser, so a blank secret always means keep. Every other
  // setting of the row belongs to the LinkedIn connector and stays.
  getLinkedInOAuthDeps().changeSettings((stored) => ({
    ...stored,
    ...(trimmedClientId ? { clientId: trimmedClientId } : {}),
    ...(trimmedClientSecret ? { clientSecret: trimmedClientSecret } : {}),
    // True only for a LinkedIn app whose one product is the Community Management
    // API: Connect then asks for company page scopes instead of sign-in scopes.
    // The box is part of every submit, so an absent value means it is unticked.
    organizationPosting: parsed.organizationPosting === "true",
  }));
  // No redirect: the setup page is already the current route. Returning
  // normally lets the client form show a success notification and refresh the
  // server component (mirrors google-oauth-connector's save action, which also
  // does not redirect). A redirect() here would throw NEXT_REDIRECT, which the
  // client form's try/catch would mis-handle as a save failure.
}
