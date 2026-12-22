import type { Settings } from "./feed";

export const ADMIN = "/admin";
export const SIGN_IN = "/admin/sign-in";

/**
 * The people who may open the private page, by their id in the sign-in service. Anybody can
 * create an account there, so being signed in is not enough. Null while a setting is missing.
 */
export function ownersFrom(settings: Settings): ReadonlySet<string> | null {
  const owners = new Set((settings.ADMIN_USER_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean));
  const signIn = settings.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() && settings.CLERK_SECRET_KEY?.trim();
  return signIn && owners.size > 0 ? owners : null;
}

/** Everything below /admin is closed to others, also pages that forget to check it themselves. */
export const isOpenToAll = (pathname: string): boolean =>
  pathname === SIGN_IN || pathname.startsWith(`${SIGN_IN}/`);
