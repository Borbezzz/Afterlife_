import { visibleProjects } from "@/lib/intelligence";
import { workspaceForPage } from "@/lib/workspace";
import type { Metadata } from "next";
import { Suspense } from "react";

import { IntrosClient } from "@/components/intros/intros-client";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Introductions",
  description: "Draft evidence-backed introductions between London builders whose projects, skills, or interests belong in the same conversation.",
  pathname: "/intros",
  noIndex: true,
});

export default function Page() {
  return <section className="mx-auto w-full max-w-[76rem] px-4 py-8 sm:px-5"><Suspense fallback={<p className="text-sm text-muted-foreground">Loading intro drafts…</p>}><Drafts /></Suspense></section>;
}

async function Drafts() {
  const [local, visible] = await Promise.all([workspaceForPage(), visibleProjects()]);
  const projects = visible.map(({ id, slug, title, team, url, github_repo }) => ({
    id, slug, title, url, github_repo,
    team: team.map(({ id, name, devpost_username }) => ({ id, name, devpost_username })),
  })).sort((a, b) => a.title.localeCompare(b.title));
  return <IntrosClient projects={projects} local={local} zero={local && Boolean(process.env.ZERO_DRAFT_ENDPOINT)} />;
}
