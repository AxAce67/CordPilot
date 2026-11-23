import { createDb, runMigrations } from "./client";

const db = createDb();
await runMigrations(db);
await db.$client.end();
console.log("migrations applied");
