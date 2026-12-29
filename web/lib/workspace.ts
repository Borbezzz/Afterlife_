import "server-only";

import { headers } from "next/headers";
import { localWorkspaceHost } from "./local-access";

// This controls the UI only. Each private API also checks the request origin.
export async function workspaceForPage() {
  const request = await headers();
  return localWorkspaceHost(request.get("x-forwarded-host") ?? request.get("host"));
}
