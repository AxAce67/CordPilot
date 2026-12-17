import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { Actor, Ctx } from "@cordpilot/core";
import { expect, it } from "vitest";
import { createMcpServer } from "../src";

it("publishes an object input schema for every tool, including the dashboard-only operations", async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await createMcpServer({} as Ctx, {} as Actor, () => {}).connect(a);
  const client = new Client({ name: "test", version: "0" });
  await client.connect(b);
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name)).toEqual(
    expect.arrayContaining([
      "get_staff",
      "plan_staff",
      "get_member",
      "list_member_reviews",
      "plan_member_review",
      "list_backups",
      "get_backup",
      "plan_ticket_assignment",
      "plan_channel_copy",
      "list_event_users",
      "get_server_stats",
      "list_giveaways",
      "list_polls",
      "get_levels",
      "plan_levels",
    ]),
  );
  for (const t of tools) expect(t.inputSchema.type, t.name).toBe("object");
  expect(JSON.stringify(tools.find((t) => t.name === "plan_staff")!.inputSchema)).toContain("revoke");
  await client.close();
});
