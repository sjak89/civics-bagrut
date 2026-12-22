import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { routes } from "@/config/navigation";
import { createClient } from "@/lib/supabase/server";

const types = ["email", "signup", "recovery"] as const;

/**
 * Where links in emails land. Our templates send `token_hash`, which works on any
 * device. The default Supabase templates send `code`, which works only in the browser
 * that asked for the email.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const code = params.get("code");
  const type = types.find((item) => item === params.get("type")) ?? "email";

  const supabase = await createClient();
  let failed = true;
  if (tokenHash) {
    failed = Boolean((await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error);
  } else if (code) {
    failed = Boolean((await supabase.auth.exchangeCodeForSession(code)).error);
  }

  const destination = failed
    ? `${type === "recovery" ? routes.forgotPassword : routes.login}?error=link`
    : type === "recovery"
      ? routes.resetPassword
      : routes.dashboard;
  // A relative address keeps the visitor on the host they used, also behind a proxy.
  return new NextResponse(null, {
    status: 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
}
