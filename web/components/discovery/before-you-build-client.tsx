"use client";

import { useRef, useState } from "react";
import { Search, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";

import { ProjectResult } from "@/components/projects/project-result";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { SearchResult, RetrievalStatus } from "@/lib/contracts";

type SearchResponse = {
  query: string;
  results: SearchResult[];
  retrieval: RetrievalStatus;
  summary?: string;
  mode?: string;
  warning?: string;
};

export function BeforeYouBuildClient({ local, topics }: { local: boolean; topics: string[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeOnly, setActiveOnly] = useState(false);
  const searchSequence = useRef(0);

  async function search(nextQuery = query, onlyActive = activeOnly) {
    const sequence = ++searchSequence.current;
    if (!nextQuery.trim()) {
      setError("Describe the thing you are considering building.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(local ? "/api/search" : "/api/archive", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          query: nextQuery,
          limit: 5,
          activeOnly: onlyActive,
          filters: onlyActive ? { liveness: "alive" } : undefined,
        }),
      });
      const payload = (await response.json()) as SearchResponse & { error?: string };
      if (!response.ok) throw new Error(payload.error || "Search could not run.");
      if (sequence === searchSequence.current) setResult(payload);
    } catch (cause) {
      if (sequence === searchSequence.current)
        setError(cause instanceof Error ? cause.message : "Search could not run.");
    } finally {
      if (sequence === searchSequence.current) setLoading(false);
    }
  }

  return (
    <div className="space-y-7">
      <section className="border-b border-border pb-7">
        <h1 className="text-3xl font-semibold tracking-tight">Before you build</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Search past hackathons for similar projects, then follow the evidence back to each team.
        </p>
        <form
          className="mt-5 flex flex-col gap-3 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <Input
            aria-label="Describe your idea"
            maxLength={500}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Describe your idea or name a technology"
            className="h-10 sm:flex-1"
          />
          <Button type="submit" size="lg" className="h-10 px-4" disabled={loading || !query.trim()}>
            {loading ? <Spinner /> : <Search />}Search projects
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {topics.length ? <span className="text-xs text-muted-foreground">Popular tools</span> : null}
          {topics.map((example) => (
            <Button
              key={example}
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto border border-border py-1.5 text-left text-xs"
              onClick={() => {
                setQuery(example);
                void search(example);
              }}
            >
              {example}
            </Button>
          ))}
          <label className="flex items-center gap-2 text-sm sm:ml-auto">
            <Checkbox
              checked={activeOnly}
              onCheckedChange={(checked) => {
                const onlyActive = Boolean(checked);
                setActiveOnly(onlyActive);
                if (result || loading) void search(query, onlyActive);
              }}
            />{" "}
            Active projects only
          </label>
        </div>
      </section>

      {error ? (
        <section role="alert" className="border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <p>{error}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void search()}>
            <RotateCcw />
            Try again
          </Button>
        </section>
      ) : null}
      {result ? (
        <section aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="text-lg font-semibold">Closest prior work</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {result.summary || `Results for “${result.query}”`}
              </p>
            </div>
            {result.mode ? (
              <Badge variant="outline" size="sm" radius="full">
                {result.retrieval.provider === "cognee"
                  ? "Graph search"
                  : result.retrieval.provider === "embeddings"
                    ? "Semantic search"
                    : "Keyword search"}
              </Badge>
            ) : null}
          </div>
          {result.warning ? <p className="mt-3 text-xs text-muted-foreground">{result.warning}</p> : null}
          {result.results.length ? (
            <div className="mt-5">
              {result.results.map((item) => (
                <ProjectResult
                  key={item.project.id}
                  item={item}
                  onDraft={(id) => router.push(`/intros?project=${encodeURIComponent(id)}`)}
                />
              ))}
            </div>
          ) : (
            <div className="py-10 text-sm text-muted-foreground">
              No matching projects yet. Try a broader problem or a different technology.
            </div>
          )}
        </section>
      ) : (
        <section className="py-8 text-sm text-muted-foreground">
          {loading
            ? "Searching the archive…"
            : "Enter an idea above or select a popular tool to see the projects that use it."}
        </section>
      )}
    </div>
  );
}
