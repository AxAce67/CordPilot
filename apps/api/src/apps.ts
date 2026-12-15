import { Hono } from "hono";
import type { Pool } from "pg";

type Env = { Variables: { userId: string } };

const LIST = `
  select c."clientId" as id, coalesce(nullif(cl.name, ''), c."clientId") as name, cl.uri, cl.icon, c."createdAt" as granted,
    greatest(
      (select max(a."createdAt") from "oauthAccessToken" a where a."userId" = c."userId" and a."clientId" = c."clientId"),
      (select max(r."createdAt") from "oauthRefreshToken" r where r."userId" = c."userId" and r."clientId" = c."clientId")
    ) as "lastUsed"
  from "oauthConsent" c left join "oauthClient" cl on cl."clientId" = c."clientId"
  where c."userId" = $1
  order by "lastUsed" desc nulls last`;

export function connectedApps(pool: Pool) {
  const routes = new Hono<Env>();
  routes.get("/", async (c) => c.json((await pool.query(LIST, [c.get("userId")])).rows));
  routes.post("/:client/revoke", async (c) => {
    const params = [c.get("userId"), c.req.param("client")];
    const db = await pool.connect();
    try {
      await db.query("begin");
      for (const table of ["oauthConsent", "oauthAccessToken", "oauthRefreshToken"])
        await db.query(`delete from "${table}" where "userId" = $1 and "clientId" = $2`, params);
      await db.query("commit");
    } catch (e) {
      await db.query("rollback");
      throw e;
    } finally {
      db.release();
    }
    return c.json({ ok: true });
  });
  return routes;
}
