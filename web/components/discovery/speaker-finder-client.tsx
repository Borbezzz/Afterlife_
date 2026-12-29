"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Download, ExternalLink, Search } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { SpeakerCandidate, RetrievalStatus } from "@/lib/contracts";
import { archiveCsv } from "@/lib/export";
import { projectHref } from "@/lib/routes";
import { safeExternalUrl } from "@/lib/urls";

type SpeakerResponse = {
  candidates: SpeakerCandidate[];
  retrieval: RetrievalStatus;
  summary?: string;
  warning?: string;
  query: string;
};

export function SpeakerFinderClient({ local, topics }: { local: boolean; topics: string[] }) {
  const [topic, setTopic] = useState("");
  const [limit, setLimit] = useState("5");
  const [data, setData] = useState<SpeakerResponse | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchSequence = useRef(0);

  async function find(value = topic) {
    const query = value.trim();
    if (!query) return;
    const sequence = ++searchSequence.current;
    setLoading(true);
    setError(null);
    setSelected([]);
    setData(null);
    try {
      const response = await fetch(local ? "/api/speakers" : "/api/archive", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "speakers", topic: query, limit: Number(limit) }),
      });
      const payload = (await response.json()) as SpeakerResponse & { error?: string };
      if (!response.ok) throw new Error(payload.error || "Speaker search could not run.");
      if (sequence === searchSequence.current) setData({ ...payload, query });
    } catch (cause) {
      if (sequence === searchSequence.current)
        setError(cause instanceof Error ? cause.message : "Speaker search could not run.");
    } finally {
      if (sequence === searchSequence.current) setLoading(false);
    }
  }

  async function exportCsv() {
    const items = data?.candidates.filter((candidate) => selected.includes(candidate.person.id)) ?? [];
    if (!items.length) return;
    setError(null);
    try {
      let blob: Blob;
      if (local) {
        const response = await fetch("/api/export", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind: "speakers", items }),
        });
        if (!response.ok) throw new Error();
        blob = await response.blob();
      } else {
        blob = new Blob([archiveCsv("speakers", items)], { type: "text/csv;charset=utf-8" });
      }
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = "afterlife-speakers.csv";
      link.click();
      URL.revokeObjectURL(href);
    } catch {
      setError("CSV export failed. Your selection is still here. Please try again.");
    }
  }

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
  }

  return (
    <div className="space-y-7">
      <section className="border-b pb-7">
        <h1 className="text-3xl font-semibold tracking-tight">Find speakers</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Find builders by what they’ve made. Check the projects and confirm each person’s availability before
          inviting them.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void find();
          }}
          className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_auto_auto]"
        >
          <Input
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            placeholder="Topic or technology"
            maxLength={500}
            aria-label="Speaker topic"
            className="col-span-2 h-10 sm:col-span-1"
          />
          <select
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
            aria-label="Number of speakers"
            className="h-10 rounded-lg border px-3 text-sm"
          >
            {[5, 10, 20].map((n) => (
              <option key={n} value={n}>
                {n} people
              </option>
            ))}
          </select>
          <Button type="submit" className="h-10 px-4" disabled={loading || !topic.trim()}>
            {loading ? <Spinner /> : <Search />}Find speakers
          </Button>
        </form>
        {topics.length ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Popular tools</span>
            {topics.map((item) => (
              <Button
                key={item}
                variant="outline"
                size="sm"
                onClick={() => {
                  setTopic(item);
                  void find(item);
                }}
              >
                {item}
              </Button>
            ))}
          </div>
        ) : null}
      </section>
      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
          {error}
        </p>
      ) : null}
      {data ? (
        <section aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold">Builders working with {data.query}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {data.summary || `Select builders to download a shortlist with project links.`}
              </p>
            </div>
            <Button variant="outline" disabled={!selected.length} onClick={() => void exportCsv()}>
              <Download />
              Download CSV ({selected.length})
            </Button>
          </div>
          {data.warning ? <p className="mt-3 text-xs text-muted-foreground">{data.warning}</p> : null}
          <div className="divide-y">
            {data.candidates.map(({ person, projects, reasons }) => {
              const name = person.name || person.github_login || person.devpost_username || "Unnamed builder";
              const profile = safeExternalUrl(person.devpost_url);
              return (
                <article
                  key={person.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
                >
                  <Checkbox
                    className="mt-1"
                    checked={selected.includes(person.id)}
                    onCheckedChange={() => toggle(person.id)}
                    aria-label={`Select ${name}`}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-semibold">{name}</h3>
                      {profile ? (
                        <a
                          href={profile}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline"
                        >
                          Devpost <ExternalLink className="size-3" />
                        </a>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{reasons.join(" · ")}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {projects.map((p) => (
                        <Link
                          key={p.id}
                          href={projectHref(p)}
                          className="rounded-md border px-2 py-1 text-xs hover:bg-muted"
                        >
                          {p.title}
                        </Link>
                      ))}
                    </div>
                  </div>
                  {projects[0] ? (
                    <Link
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                        className: "col-start-2 justify-self-start sm:col-start-3",
                      })}
                      href={`/intros?project=${encodeURIComponent(projects[0].id)}&person=${encodeURIComponent(person.id)}`}
                    >
                      Draft an intro
                    </Link>
                  ) : null}
                </article>
              );
            })}
          </div>
          {!data.candidates.length ? (
            <p className="py-10 text-sm text-muted-foreground">No public profiles match. Try a broader topic.</p>
          ) : null}
        </section>
      ) : (
        <p role="status" className="py-8 text-sm text-muted-foreground">
          {loading ? "Checking project teams…" : "Search a topic to create a shortlist."}
        </p>
      )}
    </div>
  );
}
