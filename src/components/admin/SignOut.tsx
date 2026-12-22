import { SignOutButton } from "@clerk/nextjs";
import { SIGN_IN } from "@/lib/admin/access";

/** Ends the session on every site that shares the sign-in. */
export default function SignOut() {
  return (
    <SignOutButton redirectUrl={SIGN_IN}>
      <button type="button" className="min-h-11 cursor-pointer text-sm text-zinc-400 underline-offset-4 hover:text-zinc-100 hover:underline">
        Sign out
      </button>
    </SignOutButton>
  );
}
