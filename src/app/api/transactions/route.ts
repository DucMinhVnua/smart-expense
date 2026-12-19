import { handle } from "@/features/transactions/server/api";
export function GET(req: Request) {
  return handle(req, "list");
}
