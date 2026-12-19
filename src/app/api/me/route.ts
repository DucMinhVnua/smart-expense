import { currentUser } from "@/server/auth";
export async function GET() {
  const user = await currentUser();
  const headers = { "Cache-Control": "private, no-store" };
  if (!user)
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  return Response.json({ id: user.id, name: user.name }, { headers });
}
