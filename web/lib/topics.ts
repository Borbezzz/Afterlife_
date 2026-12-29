import { visibleProjects } from "@/lib/intelligence";

export async function popularTechnologies() {
  const projects = await visibleProjects();
  const counts = new Map<string, number>();
  for (const project of projects) {
    for (const tag of new Set(project.built_with)) {
      if (tag.trim() && tag.length <= 28) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([topic]) => topic);
}
