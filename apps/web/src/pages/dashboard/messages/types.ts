export {
  MessageSchema,
  fileLimit,
  embedLength,
  type RichEmbed,
  type Control,
  type Publication,
} from "../../../../../../packages/core/src/messages/schema";
import type { Publication } from "../../../../../../packages/core/src/messages/schema";
import type { Props } from "../Fields";
export type Editor = Omit<Props, "plan"> & { value: Publication; patch: (v: Partial<Publication>) => void };
export const localTime = (iso: string) => {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
