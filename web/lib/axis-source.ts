import { createHash } from "node:crypto";
import type { Project } from "./data";

export function axisInput(p: Project) {
  return {
    id: p.id, title: p.title, tagline: p.tagline ?? null,
    description: (p.description || "").slice(0, 900),
    built_with: p.built_with ?? [], domains: p.domains ?? [],
    github_repo: p.github_repo ?? null, liveness: p.liveness ?? "unknown",
    gh_stars: p.gh_stars ?? null, gh_commits_after_event: p.gh_commits_after_event ?? null,
    gh_pushed_at: p.gh_pushed_at ?? null, is_winner: p.is_winner ?? false,
  };
}

export function axisHash(project: Project) {
  return createHash("sha256").update(JSON.stringify(axisInput(project))).digest("hex");
}
