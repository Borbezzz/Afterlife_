"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Copy, Download, Save, Send } from "lucide-react";

import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { introduction, type DraftProject } from "@/lib/drafting";
import type { IntroDraft } from "@/lib/contracts";
import { safeExternalUrl } from "@/components/projects/project-result";

type Draft = IntroDraft;

type Props = { projects: DraftProject[]; local: boolean; zero: boolean };

export function IntrosClient(props: Props) {
  const searchParams = useSearchParams();
  const project = searchParams.get("project") ?? "";
  const person = searchParams.get("person") ?? "";
  return (
    <DraftEditor
      key={JSON.stringify([project, person])}
      {...props}
      requestedProject={project}
      requestedPerson={person}
    />
  );
}

function DraftEditor({
  projects,
  local,
  zero,
  requestedProject,
  requestedPerson,
}: Props & { requestedProject: string; requestedPerson: string }) {
  const initial = projects.find((p) => p.id === requestedProject || p.slug === requestedProject);
  const [projectId, setProjectId] = useState(initial?.id ?? "");
  const [personId, setPersonId] = useState(
    initial?.team.some((member) => member.id === requestedPerson) ? requestedPerson : "",
  );
  const [senderName, setSenderName] = useState("");
  const [intent, setIntent] = useState("");
  const selected = projects.find((p) => p.id === projectId);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(local);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const active = drafts.find((draft) => draft.id === activeId) ?? drafts[0] ?? null;

  useEffect(() => {
    if (!local) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/intros", { cache: "no-store", signal: controller.signal });
        const payload = (await response.json()) as { drafts?: Draft[]; error?: string };
        if (!response.ok) throw new Error(payload.error || "Could not load drafts.");
        if (!controller.signal.aborted) setDrafts(payload.drafts ?? []);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load drafts.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [local]);

  async function createDraft() {
    if (!selected || creating || !intent.trim() || !senderName.trim()) return;
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      let draft: Draft;
      if (local) {
        const response = await fetch("/api/intro", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ projectId, personId: personId || undefined, senderName, intent }),
        });
        const payload = (await response.json()) as Draft & { error?: string };
        if (!response.ok) throw new Error(payload.error || "Could not create a draft.");
        draft = payload;
      } else {
        draft = {
          ...introduction(selected, personId, intent, senderName),
          id: crypto.randomUUID(),
          status: "draft",
          mode: "local",
          created_at: new Date().toISOString(),
        };
      }
      setDrafts((current) => [draft, ...current]);
      setActiveId(draft.id);
      setNotice(
        local ? "Created a draft in this workspace." : "Draft ready. Copy or download it before leaving this page.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create a draft.");
    } finally {
      setCreating(false);
    }
  }

  function update(field: "subject" | "body", value: string) {
    if (!active) return;
    setDrafts((current) => current.map((draft) => (draft.id === active.id ? { ...draft, [field]: value } : draft)));
    setError(null);
    setNotice(null);
  }

  async function save() {
    if (!active || saving || sending) return;
    const draft = active;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/intros", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: draft.id, subject: draft.subject, body: draft.body }),
      });
      const payload = (await response.json().catch(() => null)) as (Draft & { error?: string }) | null;
      if (!response.ok || !payload) throw new Error(payload?.error || "Could not save changes.");
      setDrafts((current) => current.map((item) => (item.id === draft.id ? { ...item, ...payload } : item)));
      setNotice("Saved as a draft.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(`${active.subject}\n\n${active.body}`);
      setError(null);
      setNotice("Copied to clipboard.");
    } catch {
      setError("Your browser could not copy this draft. Select the text and copy it manually.");
      setNotice(null);
    }
  }

  function download() {
    if (!active) return;
    const blob = new Blob([`${active.subject}\n\n${active.body}`], { type: "text/plain" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "afterlife-intro-draft.txt";
    anchor.click();
    URL.revokeObjectURL(href);
  }

  async function sendToZero() {
    if (!active || sending || saving) return;
    const draft = active;
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/zero", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          draftId: draft.id,
          projectId: draft.projectId,
          personName: draft.personName,
          subject: draft.subject,
          body: draft.body,
          evidence: draft.evidence,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        available?: boolean;
        message?: string;
        error?: string;
      } | null;
      if (response.status === 503) {
        setNotice(payload?.message || "Zero draft creation is not configured. This draft has not been sent.");
        return;
      }
      if (!response.ok) throw new Error(payload?.error || payload?.message || "Could not send this draft to Zero.");
      setNotice(
        payload?.available
          ? "Draft saved in Zero for human review. Nothing has been sent."
          : payload?.message || "Zero did not accept this draft.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send this draft to Zero.");
    } finally {
      setSending(false);
    }
  }

  const busy = loading || creating || saving || sending;
  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-3xl font-semibold tracking-tight">Intro drafts</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {local ? "Drafts are saved in this local workspace." : "Drafts stay in this page until you leave."}{" "}
          Nothing is sent automatically.
        </p>
      </section>
      <form
        className="grid gap-4 rounded-xl border bg-muted/30 p-5 text-sm md:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          void createDraft();
        }}
      >
        <label className="grid min-w-0 gap-2 font-medium">
          Project
          <select
            className="h-10 w-full min-w-0 rounded-lg border bg-background px-2 font-normal"
            required
            value={projectId}
            disabled={busy}
            onChange={(event) => {
              setProjectId(event.target.value);
              setPersonId("");
            }}
          >
            <option value="">Choose a project</option>
            {projects.map((p) => (
              <option value={p.id} key={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-2 font-medium">
          Recipient
          <select
            className="h-10 w-full min-w-0 rounded-lg border bg-background px-2 font-normal"
            value={personId}
            disabled={!selected || busy}
            onChange={(event) => setPersonId(event.target.value)}
          >
            <option value="">Project team</option>
            {selected?.team.map((member) => (
              <option value={member.id} key={member.id}>
                {member.name || member.devpost_username || "Team member"}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-2 font-medium">
          Your name
          <Input
            required
            maxLength={120}
            className="h-10 bg-background font-normal"
            value={senderName}
            disabled={busy}
            onChange={(event) => setSenderName(event.target.value)}
          />
        </label>
        <label className="grid min-w-0 gap-2 font-medium md:col-span-3">
          Why you want to connect
          <textarea
            required
            maxLength={500}
            rows={2}
            placeholder="What caught your attention? What would you like to ask?"
            value={intent}
            onChange={(event) => setIntent(event.target.value)}
            disabled={busy}
            className="w-full resize-y rounded-lg border bg-background px-3 py-2 font-normal"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-3">
          <p className="text-xs text-muted-foreground">
            {requestedProject && !selected && !initial
              ? "This project is unavailable. Choose a different record."
              : "Check the recipient and context before sharing."}
          </p>
          <Button type="submit" disabled={!selected || !senderName.trim() || !intent.trim() || busy}>
            {creating ? <Spinner /> : null}Create draft
          </Button>
        </div>
      </form>
      {error ? (
        <p role="alert" className="border border-destructive/30 bg-destructive/5 p-3 text-sm">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="border border-border bg-muted/40 p-3 text-sm">
          {notice}
        </p>
      ) : null}
      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Spinner />
          Loading drafts…
        </div>
      ) : !drafts.length ? null : (
        <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="min-w-0 border-b border-border pb-4 lg:border-r lg:border-b-0 lg:pr-4">
            <h2 className="text-sm font-semibold">{local ? "Saved drafts" : "Page drafts"}</h2>
            <div className="mt-3 flex gap-2 overflow-x-auto lg:block lg:space-y-1">
              {drafts.map((draft) => (
                <button
                  key={draft.id}
                  type="button"
                  onClick={() => setActiveId(draft.id)}
                  className={`min-w-48 rounded-lg border px-3 py-2 text-left text-sm lg:w-full ${active?.id === draft.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}
                >
                  <span className="block truncate font-medium">{draft.personName || "Builder intro"}</span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{draft.subject}</span>
                </button>
              ))}
            </div>
          </aside>
          {active ? (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{active.personName || "Intro draft"}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Created {new Date(active.created_at).toLocaleString()}
                  </p>
                </div>
                <Badge variant="warning-light" size="sm" radius="full">
                  {active.mode === "openai" ? "AI draft" : "Template draft"}
                </Badge>
              </div>
              <label className="mt-5 block text-sm font-medium">
                Subject
                <Input
                  value={active.subject}
                  onChange={(event) => update("subject", event.target.value)}
                  className="mt-2"
                  disabled={saving || sending}
                />
              </label>
              <label className="mt-5 block text-sm font-medium">
                Message
                <textarea
                  value={active.body}
                  onChange={(event) => update("body", event.target.value)}
                  className="mt-2 min-h-56 w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  disabled={saving || sending}
                />
              </label>
              <div className="mt-5 flex flex-wrap gap-2">
                {local ? (
                  <Button onClick={() => void save()} disabled={saving || sending}>
                    {saving ? <Spinner /> : <Save />}Save draft
                  </Button>
                ) : null}
                <Button variant="outline" onClick={() => void copy()} disabled={sending}>
                  <Copy />
                  Copy
                </Button>
                <Button variant="outline" onClick={download} disabled={sending}>
                  <Download />
                  Download
                </Button>
                {zero ? (
                  <Button variant="outline" onClick={() => void sendToZero()} disabled={sending || saving}>
                    {sending ? <Spinner /> : <Send />}
                    {sending ? "Sending…" : "Save in Zero"}
                  </Button>
                ) : null}
              </div>
              <section className="mt-7 border-t border-border pt-5">
                <h3 className="font-semibold">Why this introduction</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Keep these references with the draft so the recipient can verify the context.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {active.evidence?.length ? (
                    active.evidence.map((evidence, index) => {
                      const url = safeExternalUrl(evidence.url);
                      return url ? (
                        <a
                          key={index}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
                        >
                          {evidence.source}: {evidence.label}
                        </a>
                      ) : (
                        <span
                          key={index}
                          className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground"
                        >
                          {evidence.source}: {evidence.label}
                        </span>
                      );
                    })
                  ) : (
                    <p className="text-sm text-muted-foreground">No evidence was attached to this draft.</p>
                  )}
                </div>
              </section>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
