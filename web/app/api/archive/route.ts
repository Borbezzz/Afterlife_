import type { Project } from "@/lib/data";
import { findSpeakersWithStatus, limitValue, searchProjectsWithStatus, validateText } from "@/lib/intelligence";
import { body, jsonError } from "@/lib/intelligence/http";

// Project only public fields. Local preferences may exclude a builder, but
// claim identifiers, contact preferences and private workspace data stay out.
function projectSummary(p: Project) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    tagline: p.tagline,
    description: p.description?.slice(0, 280),
    domains: p.domains,
    built_with: p.built_with,
    likes: p.likes,
    gh_stars: p.gh_stars,
    is_winner: p.is_winner,
    liveness: p.liveness,
  };
}

/** Read-only. No model calls, writes, paid retrieval, or logs on public hosts. */
export async function POST(request: Request) {
  let input: Record<string, unknown>;
  let query: string;
  try {
    input = await body(request);
    query =
      input.kind === "speakers" ? validateText(input.topic, "topic", 500) : validateText(input.query, "query", 500);
  } catch (error) {
    return jsonError(error);
  }
  try {
    const limit = limitValue(input.limit, 5, 20);
    if (input.kind === "speakers") {
      const topic = query;
      const { candidates, retrieval } = await findSpeakersWithStatus(topic, limit, "archive");
      return Response.json({
        retrieval,
        candidates: candidates.map(({ person, projects, score, reasons, evidence }) => ({
          person: {
            id: person.id,
            name: person.name,
            devpost_username: person.devpost_username,
            devpost_url: person.devpost_url,
          },
          projects: projects.map(projectSummary),
          score,
          reasons,
          evidence,
        })),
      });
    }
    const filters = input.activeOnly === true ? { liveness: "alive" } : undefined;
    const { results, retrieval } = await searchProjectsWithStatus(query, limit, filters, "archive");
    return Response.json({
      query,
      retrieval,
      mode: "local",
      results: results.map(({ project, score, reasons, evidence }) => ({
        project: projectSummary(project),
        score,
        reasons,
        evidence,
      })),
    });
  } catch {
    return jsonError(new Error("The archive is temporarily unavailable. Please try again."), 503);
  }
}
