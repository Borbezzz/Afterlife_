import { Suspense } from "react";
import { workspaceForPage } from "@/lib/workspace";
import { PageFrame } from "@/components/shell/page-frame";
import type { Metadata } from "next";

import { AgentRunLog } from "@/components/log/agent-run-log";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Agent log",
  description: "Review the Afterlife agent's searches, evidence checks, and where the archive could not make a confident match.",
  pathname: "/log",
  noIndex: true,
});

export default function Page() {
  return <Suspense fallback={<PageFrame title="Workspace" />}><LocalPage /></Suspense>;
}

async function LocalPage() {
  if (!await workspaceForPage()) {
    return <PageFrame title="Local workspace only" description="Run Afterlife on localhost to access your profile preferences and operation history." />;
  }

  return <AgentRunLog />;
}
