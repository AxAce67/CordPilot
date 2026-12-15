import { userLanguages } from "@cordpilot/db";
import { eq } from "drizzle-orm";
import type { Ctx } from "./access";
import { isLang, type Lang } from "./i18n";

/** The language someone chose on the website, if they did. */
export async function userLang(ctx: Pick<Ctx, "db">, userId: string | null): Promise<Lang | null> {
  if (!userId) return null;
  const [row] = await ctx.db
    .select({ lang: userLanguages.lang })
    .from(userLanguages)
    .where(eq(userLanguages.userId, userId));
  return isLang(row?.lang) ? row.lang : null;
}

export const saveUserLang = (ctx: Pick<Ctx, "db">, userId: string, lang: Lang) =>
  ctx.db
    .insert(userLanguages)
    .values({ userId, lang })
    .onConflictDoUpdate({ target: userLanguages.userId, set: { lang } });
