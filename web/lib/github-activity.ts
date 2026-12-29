export type GithubActivity = {
  repository: string;
  stars: number;
  pushedAt: string | null;
  archived: boolean;
};

export function parseActivity(value: unknown): GithubActivity {
  const data = value as Record<string, unknown> | null;
  if (!data || typeof data.full_name !== "string" ||
      typeof data.stargazers_count !== "number" || !Number.isSafeInteger(data.stargazers_count) || data.stargazers_count < 0 ||
      typeof data.archived !== "boolean" ||
      (data.pushed_at !== null && (typeof data.pushed_at !== "string" || !Number.isFinite(Date.parse(data.pushed_at))))) {
    throw new Error("GitHub returned incomplete activity data.");
  }
  return { repository: data.full_name, stars: data.stargazers_count, pushedAt: data.pushed_at, archived: data.archived };
}
