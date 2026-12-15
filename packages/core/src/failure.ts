import { t } from "./i18n";

export function safeFailure(error: unknown) {
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  return typeof code === "number" ? `Discord API error (${code})` : t("Something went wrong");
}
