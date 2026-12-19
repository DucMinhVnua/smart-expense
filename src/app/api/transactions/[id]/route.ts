import { handle } from "@/features/transactions/server/api";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, ctx: Context) {
  return handle(req, "edit", (await ctx.params).id);
}
export async function DELETE(req: Request, ctx: Context) {
  return handle(req, "delete", (await ctx.params).id);
}
