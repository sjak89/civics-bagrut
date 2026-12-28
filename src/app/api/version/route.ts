import { NextResponse } from "next/server";

import { appVersion } from "@/config/version";

/** Which version the server runs. An open app compares it with its own. */
export function GET() {
  return NextResponse.json({ version: appVersion });
}
