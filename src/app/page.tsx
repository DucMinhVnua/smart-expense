import { requireUser } from "@/server/auth";
import { redirect } from "next/navigation";
export default async function Home() {
  await requireUser();
  redirect("/dashboard");
}
