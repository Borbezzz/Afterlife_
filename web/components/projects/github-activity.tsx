"use client";

import { useState } from "react";
import { RefreshCw, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { githubRepositoryUrl } from "@/lib/urls";
import { parseActivity, type GithubActivity } from "@/lib/github-activity";

export function RepositoryActivity({ repository }: { repository: string }) {
  const [activity, setActivity] = useState<GithubActivity | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  if (!githubRepositoryUrl(repository)) return null;

  async function check() {
    setLoading(true);
    setError("");
    setActivity(null);
    try {
      // Only a deliberate click contacts GitHub. Never send a workspace token.
      const response = await fetch(`https://api.github.com/repos/${repository}`, {
        headers: { Accept: "application/vnd.github+json" },
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(10000),
      });
      if (response.status === 404) throw new Error("This repository is no longer publicly accessible.");
      if (response.status === 403 || response.status === 429)
        throw new Error("GitHub declined the request. Try again later.");
      if (!response.ok) throw new Error("Couldn’t load repository activity.");
      setActivity(parseActivity(await response.json()));
    } catch (cause) {
      setError(
        cause instanceof Error && cause.name === "Error"
          ? cause.message
          : "Couldn’t reach GitHub. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-label="GitHub activity" className="space-y-2 border-t pt-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-medium">{activity?.repository || repository}</span>
        <Button variant="outline" size="sm" onClick={check} disabled={loading}>
          <RefreshCw className={loading ? "animate-spin" : ""} />
          {loading ? "Checking…" : activity ? "Refresh GitHub" : "Check GitHub now"}
        </Button>
      </div>
      <div aria-live="polite">
        {activity ? (
          <div className="flex flex-wrap gap-3 text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Star className="size-3.5" />
              {activity.stars} {activity.stars === 1 ? "star" : "stars"}
            </span>
            <span>
              {activity.pushedAt
                ? `Last push ${new Date(activity.pushedAt).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" })}`
                : "No recorded pushes"}
            </span>
            {activity.archived ? <span>Archived on GitHub</span> : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {error || "Check the latest push and star count directly on GitHub."}
          </p>
        )}
      </div>
    </section>
  );
}
