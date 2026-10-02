import FgaLogin from "@/components/auth/fga-login";
import { safeNext } from "@/lib/auth";

export const metadata = { title: "Sign in | FGA Report Manager" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  return <FgaLogin next={safeNext(sp.next)} expired={sp.error === "expired"} />;
}
