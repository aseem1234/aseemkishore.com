import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { isOpenToAll, ownersFrom, SIGN_IN } from "@/lib/admin/access";

/** Runs for the private pages only. The public site never passes through here. */
export const config = { matcher: "/admin/:path*" };

const owners = ownersFrom(process.env);

const admit = (request: NextRequest, isOwner: boolean) =>
  isOwner || isOpenToAll(request.nextUrl.pathname)
    ? NextResponse.next()
    : NextResponse.redirect(new URL(SIGN_IN, request.url));

const withSession =
  owners &&
  clerkMiddleware(
    async (auth, request) => {
      const { userId } = await auth();
      return admit(request, userId !== null && owners.has(userId));
    },
    {
      signInUrl: SIGN_IN,
      // A session that was made for another site of the same sign-in is not accepted here.
      authorizedParties:
        process.env.VERCEL_ENV === "production" ? ["https://aseemkishore.com", "https://www.aseemkishore.com"] : undefined,
      contentSecurityPolicy: { strict: true, directives: { "frame-ancestors": ["none"], "base-uri": ["none"] } },
    },
  );

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const response = (withSession ? await withSession(request, event) : null) ?? admit(request, false);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
