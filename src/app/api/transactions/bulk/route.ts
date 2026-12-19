import { handle } from "@/features/transactions/server/api";
export function POST(req: Request) {
  return handle(req, "bulk");
}
