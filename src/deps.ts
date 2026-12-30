// The server action can be bundled separately from register(), so the change
// that register() binds to the host sits in a slot on globalThis.

export type StoredSettings = Record<string, unknown>;

export type LinkedInOAuthDeps = {
  /** Applies a change to the settings as they are stored at that moment. The host
   * may run a change more than once, so a change only computes. */
  changeSettings(change: (stored: StoredSettings) => StoredSettings): void;
};

const key = Symbol.for("@cinatra-ai/linkedin-oauth-connector:deps/v1");
const holder = globalThis as typeof globalThis & { [key]?: LinkedInOAuthDeps };

export function registerLinkedInOAuthConnector(deps: LinkedInOAuthDeps | undefined) {
  holder[key] = deps;
}

export function getLinkedInOAuthDeps(): LinkedInOAuthDeps {
  const deps = holder[key];
  if (!deps) throw new Error("The LinkedIn OAuth connector is not active.");
  return deps;
}
