import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { ExploreAgent } from "@/components/agent/explore-agent";
import { StarMap, type MapProject } from "@/components/explore/star-map";
import { workspaceForPage } from "@/lib/workspace";
import { PageFrame } from "@/components/shell/page-frame";
import { getAxesSnapshot } from "@/lib/axes";
import { getSnapshot } from "@/lib/data";
import { getLocalProfiles } from "@/lib/local-store";
import { pageMetadata } from "@/lib/metadata";
import { projectVisibility } from "@/lib/visibility";
import { getProjectBriefs } from "@/lib/project-briefs";

export const metadata: Metadata = pageMetadata({
  title: "Explore London hackathon projects",
  description:
    "Search a 3D archive of London hackathon projects, see what survived beyond the event, and find the people behind it.",
  pathname: "/explore",
});

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <PageFrame title="Explore">
          <div className="h-96 rounded-xl border bg-muted/20" />
        </PageFrame>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}

async function ExploreContent() {
  await connection();
  const [{ projects: rawProjects, events, source }, profiles, local] = await Promise.all([
    getSnapshot(),
    getLocalProfiles(),
    workspaceForPage(),
  ]);
  const projects = projectVisibility(rawProjects, profiles);
  const [axes, briefs] = await Promise.all([getAxesSnapshot(projects), getProjectBriefs(projects)]);
  const eventById = new Map(events.map((event) => [event.id, event]));
  const mapProjects: MapProject[] = projects.map((project) => ({
    id: project.id,
    slug: project.slug,
    title: project.title,
    tagline: project.tagline,
    description: project.description,
    brief: briefs[project.id],
    liveness: project.liveness,
    livenessReason: project.liveness_reason,
    likes: project.likes,
    githubStars: project.gh_stars,
    domains: project.domains.length
      ? project.domains
      : axes.dimensions
          .filter(
            (dimension) =>
              ["ai", "climate", "health", "fintech", "devtools", "consumer"].includes(dimension.id) &&
              (axes.byProject[project.id]?.scores[dimension.id] ?? 0) >= 0.5,
          )
          .map((dimension) => dimension.label),
    inferredDomains: project.domains.length === 0,
    builtWith: project.built_with,
    event:
      project.event_id && eventById.has(project.event_id)
        ? { id: project.event_id, title: eventById.get(project.event_id)!.title }
        : null,
    url: project.url,
    githubRepo: project.github_repo,
    links: project.links,
    team: project.team.map((person) => ({
      id: person.id,
      name: person.name,
      devpostUrl: person.devpost_url,
      githubLogin: person.github_login,
    })),
  }));
  const builders = new Set(projects.flatMap((project) => project.team.map((person) => person.id))).size;
  return (
    <div className="mx-auto w-full max-w-[76rem] px-4 py-6 sm:px-5">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Explore the archive</h1>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            Follow a project from its hackathon to the people and code behind it.
          </p>
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">
          {projects.length} projects · {builders} builders · {events.length} events
        </p>
      </header>
      {projects.length ? (
        <div className="space-y-8">
          <StarMap projects={mapProjects} axes={axes} />
          {local && process.env.OPENAI_API_KEY ? <ExploreAgent /> : null}
        </div>
      ) : (
        <p role="status" className="afterlife-panel p-8 text-sm">
          No projects are available in {source === "supabase" ? "Supabase" : "the imported snapshot"}. Check the
          archive source and import project records.
        </p>
      )}
    </div>
  );
}
