// LinkedIn OAuth is registered as a first-class connector extension — the
// admin credentials half of the LinkedIn connector split
// (cinatra-ai/linkedin-connector#9). The operator-facing setup page is OWNED
// IN-PACKAGE (`./setup-page`) and the save action lives at `./actions`.
//
// The settings are in the row "linkedin", which the LinkedIn connector shares.
// The setup page reads them through the SDK's generic connector-config accessor;
// the save changes them through the host's settings service, which the server
// entry (`./register`) binds. No `@/` host-internal import.

export {};
