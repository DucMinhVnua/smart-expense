import { handle } from "@/features/transactions/server/api";
export function PUT(req: Request) {
  return handle(req, "budget");
}
