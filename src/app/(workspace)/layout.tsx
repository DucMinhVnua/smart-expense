import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { ledger } from "@/features/transactions/server/ledger";
import { Workspace } from "@/shared/ui/workspace";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const profile = await ledger(db, user.id).profile();
  return (
    <Workspace
      key={user.id}
      profile={profile}
      name={user.name}
      userId={user.id}
    >
      {children}
    </Workspace>
  );
}
