import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Revenue from "@/components/admin/Revenue";
import SignOut from "@/components/admin/SignOut";
import { ownersFrom, SIGN_IN } from "@/lib/admin/access";
import { loadFeed } from "@/lib/admin/feed";

export default async function AdminPage() {
  // The gate in src/proxy.ts checked this already. It is checked again next to the figures.
  const owners = ownersFrom(process.env);
  const { userId } = owners ? await auth() : { userId: null };
  if (!owners || !userId || !owners.has(userId)) redirect(SIGN_IN);
  return <Revenue answer={await loadFeed(process.env)} action={<SignOut />} />;
}
