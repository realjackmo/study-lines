import { NextResponse, type NextRequest } from "next/server";
import { getMe, lastFailure, startPage } from "@/lib/auth";

/**
 * The signed-in start page: admins go to the admin dashboard, everyone else to their own dashboard.
 * Sign-in, invitation and reset links all land here.
 */
export async function GET(request: NextRequest) {
  const me = await getMe();
  const to = request.nextUrl.clone();
  to.search = "";
  if (!me) {
    const reason = lastFailure().reason;
    to.pathname = "/login";
    if (reason) to.searchParams.set("reason", reason);
  } else {
    to.pathname = startPage(me.role);
  }
  return NextResponse.redirect(to);
}
