import { githubRepositoryUrl, safeExternalUrl } from "@/lib/urls";
import type { Project } from "./data";
import type { Evidence } from "./contracts";

export type DraftProject = Pick<Project, "id" | "slug" | "title" | "url" | "github_repo"> & {
  team: { id: string; name: string | null; devpost_username: string | null }[];
};

export function projectEvidence(project: DraftProject): Evidence[] {
  const links: Evidence[] = [];
  const source = safeExternalUrl(project.url);
  const github = githubRepositoryUrl(project.github_repo);
  if (source) links.push({ source: "Afterlife project record", label: project.title, url: source });
  if (github && project.github_repo) links.push({ source: "GitHub", label: project.github_repo, url: github });
  return links;
}

export function introduction(project: DraftProject, personId?: string, intent?: string, senderName?: string) {
  const person = project.team.find((member) => member.id === personId);
  if (personId && !person) throw new Error("That person is unavailable for introductions.");
  const personName = person?.name || person?.devpost_username || `${project.title} team`;
  const sender = senderName?.trim();
  const reason = intent?.trim();
  if (!sender || !reason) throw new Error("Add your name and why you want to connect.");
  const body = `Hi ${personName},\n\nI’m ${sender}. I came across ${project.title} in the Afterlife archive.\n\n${reason}\n\nBest,\n${sender}`;
  return { subject: `Introduction: ${project.title}`, body, personName, projectId: project.id, evidence: projectEvidence(project) };
}
