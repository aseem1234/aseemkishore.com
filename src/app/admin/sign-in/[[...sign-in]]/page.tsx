import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import SignOut from "@/components/admin/SignOut";
import { ADMIN, ownersFrom, SIGN_IN } from "@/lib/admin/access";

export default async function SignInPage() {
  const owners = ownersFrom(process.env);
  if (!owners) {
    return <Notice title="Not set up yet">The sign-in for this page has no settings yet.</Notice>;
  }
  const { userId } = await auth();
  if (!userId) {
    return (
      <div className="flex justify-center px-6 py-20">
        <SignIn routing="path" path={SIGN_IN} forceRedirectUrl={ADMIN} withSignUp={false} />
      </div>
    );
  }
  if (owners.has(userId)) redirect(ADMIN);
  return (
    <Notice title="No access with this account">
      You are signed in, but this account is not on the list for this page. Sign out to use another one.
      <span className="mt-6 block">
        <SignOut />
      </span>
    </Notice>
  );
}

const Notice = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mx-auto max-w-xl px-6 py-32">
    <h1 className="text-4xl font-semibold tracking-tight text-zinc-50">{title}</h1>
    <div className="mt-4 text-lg leading-relaxed text-zinc-300">{children}</div>
  </div>
);
