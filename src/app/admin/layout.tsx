import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { ownersFrom, SIGN_IN } from "@/lib/admin/access";

/** Private pages: made for each request, never stored, never listed. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Revenue",
  description: "Private page.",
  robots: { index: false, follow: false },
  alternates: null,
  openGraph: null,
  twitter: null,
};

/** The form's own name for the sign-in is that of another app it is shared with. */
const words = {
  signIn: {
    start: {
      title: "Sign in",
      titleCombined: "Sign in",
      subtitle: "This page is private.",
      subtitleCombined: "This page is private.",
    },
    emailCode: { title: "Check your email", subtitle: "Enter the code to continue" },
  },
};

const look = {
  variables: {
    colorBackground: "#17171d",
    colorForeground: "#f4f4f5",
    colorMutedForeground: "#a1a1aa",
    colorNeutral: "#f4f4f5",
    colorInput: "#0a0a0f",
    colorInputForeground: "#f4f4f5",
    colorPrimary: "#60a5fa",
    colorPrimaryForeground: "#0a0a0f",
  },
  // A new account could not see anything here, so the form does not offer one.
  elements: { footerAction: { display: "none" } },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!ownersFrom(process.env)) return children;
  return (
    <ClerkProvider dynamic signInUrl={SIGN_IN} afterSignOutUrl={SIGN_IN} localization={words} appearance={look}>
      {children}
    </ClerkProvider>
  );
}
