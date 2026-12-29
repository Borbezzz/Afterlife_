import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { cacheLife } from "next/cache";

import { axisHash } from "./axis-source";
import type { Project } from "@/lib/data";
import type { ClassifiedImpact } from "@/lib/map-classification";

export interface AxisDimension {
  id: string;
  label: string;
  lowLabel: string;
  highLabel: string;
}

export type ProjectAxisScores = Record<string, number>;

export interface ProjectAxis {
  id: string;
  scores: ProjectAxisScores;
  rationale: string;
  confidence: number | null;
  impact?: ClassifiedImpact & { model: string; rubricVersion: string };
}

export interface AxisSnapshot {
  model: string;
  generatedAt: string | null;
  dimensions: AxisDimension[];
  byProject: Record<string, ProjectAxis>;
  fallback: boolean;
}

interface AxisFile {
  model?: string;
  generated_at?: string;
  dimensions?: AxisDimension[];
  projects?: (ProjectAxis & { input_hash: string })[];
}

export const DEFAULT_DIMENSIONS: AxisDimension[] = [
  { id: "commercial", label: "Commercial intent", lowLabel: "Non-profit", highLabel: "Commercial" },
  { id: "deeptech", label: "Deep technology", lowLabel: "Applied software", highLabel: "Deep tech" },
  { id: "traction", label: "Public momentum", lowLabel: "Limited evidence", highLabel: "Active development" },
  { id: "ai", label: "AI & agents", lowLabel: "Low affinity", highLabel: "High affinity" },
  { id: "climate", label: "Climate", lowLabel: "Low affinity", highLabel: "High affinity" },
  { id: "health", label: "Health", lowLabel: "Low affinity", highLabel: "High affinity" },
  { id: "fintech", label: "Finance", lowLabel: "Low affinity", highLabel: "High affinity" },
  { id: "devtools", label: "Developer tools", lowLabel: "Low affinity", highLabel: "High affinity" },
  { id: "consumer", label: "Consumer", lowLabel: "Low affinity", highLabel: "High affinity" },
];

const AXES_PATH = path.join(process.cwd(), "..", "data", "project-axes.json");
const IMPACT_PATH = path.join(process.cwd(), "..", "data", "project-impact.json");
const IMPACT_DIMENSIONS: AxisDimension[] = [
  { id: "socialPotential", label: "Social impact potential", lowLabel: "Unknown / limited evidence", highLabel: "Strong supported potential" },
  { id: "demonstratedImpact", label: "Demonstrated impact", lowLabel: "No supplied outcome evidence", highLabel: "Independently verified outcomes" },
];

function clamp(value: unknown, min = 0, max = 1): number {
  const parsed = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return Math.min(max, Math.max(min, parsed));
}

// Every archive can be explored through public counts, even before a model
// has classified it. Normalise against the actual range in the current data.
const MEASURES = [
  { id: "teamSize", label: "Team size", value: (p: Project) => p.team.length },
  { id: "stackSize", label: "Tools used", value: (p: Project) => new Set(p.built_with).size },
  { id: "likes", label: "Project likes", value: (p: Project) => p.likes },
];

function normaliseAxis(entry: ProjectAxis): ProjectAxis {
  const scores = Object.fromEntries(
    Object.keys(entry.scores ?? {}).filter((key) => Number.isFinite(entry.scores[key])).map((key) => [
      key,
      key === "commercial" ? clamp(entry.scores?.[key], -1, 1) : clamp(entry.scores?.[key]),
    ]),
  ) as ProjectAxisScores;
  return {
    id: entry.id,
    scores,
    rationale: entry.rationale || "No axis rationale was supplied.",
    confidence: entry.confidence == null ? null : clamp(entry.confidence),
  };
}

/**
 * Read the optional generated axis file and guarantee every visible project has
 * a coordinate. The fallback is deliberately marked so estimates are never
 * presented as model evidence.
 */
export async function getAxesSnapshot(projects: Project[]): Promise<AxisSnapshot> {
  "use cache";
  cacheLife("minutes");
  let file: AxisFile | null = null;
  let impactFile: { model: string; rubric_version: string; projects: Array<ClassifiedImpact & { id: string; input_hash: string }> } | null = null;
  try {
    file = JSON.parse(await readFile(AXES_PATH, "utf8")) as AxisFile;
  } catch {
    // The app is usable before the offline enrichment job has produced a file.
  }
  try {
    impactFile = JSON.parse(await readFile(IMPACT_PATH, "utf8"));
  } catch { /* Impact lenses appear once their evidence extraction is available. */ }
  const impactById = new Map((impactFile?.projects ?? []).map((entry) => [entry.id, entry]));

  const source = new Map((file?.projects ?? []).filter((item) => item?.id).map((item) => [item.id, item]));
  const byProject: Record<string, ProjectAxis> = {};
  const measures = MEASURES.map((measure) => ({
    ...measure, max: projects.reduce((max, p) => Math.max(measure.value(p), max), 0),
  }));
  let classified = 0;
  let impactCount = 0;
  for (const project of projects) {
    const entry = source.get(project.id);
    const axis = entry?.input_hash === axisHash(project) ? normaliseAxis(entry) : null;
    if (axis && DEFAULT_DIMENSIONS.every(({ id }) => axis.scores[id] !== undefined)) classified++;
    const counts = Object.fromEntries(measures.map(({ id, max, value }) => [id, max ? value(project) / max : 0]));
    byProject[project.id] = {
      id: project.id,
      rationale: axis?.rationale ?? "No model classification matches the current record. Public counts are available.",
      confidence: axis?.confidence ?? null,
      scores: { ...axis?.scores, ...counts },
    };
    const impact = impactById.get(project.id);
    const sourceHash = createHash("sha256").update(JSON.stringify({ id: project.id, title: project.title || "", tagline: project.tagline || "", description: (project.description || "").slice(0, 4500) })).digest("hex");
    if (impact && impact.input_hash === sourceHash) {
      impactCount++;
      byProject[project.id] = {
        ...byProject[project.id],
        scores: { ...byProject[project.id].scores, socialPotential: impact.socialPotential.score ?? 0, demonstratedImpact: impact.demonstratedImpact.score },
        impact: { socialPotential: impact.socialPotential, demonstratedImpact: impact.demonstratedImpact, model: impactFile!.model, rubricVersion: impactFile!.rubric_version },
      };
    }

  }

  const suppliedDimensions = (file?.dimensions ?? []).filter(
    (dimension): dimension is AxisDimension => Boolean(dimension?.id && dimension.label && dimension.lowLabel && dimension.highLabel),
  );
  const baseDimensions = suppliedDimensions.length
    ? [...DEFAULT_DIMENSIONS.filter((defaultDimension) => !suppliedDimensions.some((dimension) => dimension.id === defaultDimension.id)), ...suppliedDimensions]
    : DEFAULT_DIMENSIONS;
  const dimensions = [
    ...(impactCount ? IMPACT_DIMENSIONS : []),
    ...(classified ? baseDimensions : []),
    ...measures.map(({ id, label, max }) => ({ id, label, lowLabel: "0", highLabel: String(max) })),
  ];

  return {
    model: file?.model || "Public project counts",
    generatedAt: file?.generated_at ?? null,
    dimensions,
    byProject,
    fallback: classified < projects.length || (impactCount > 0 && impactCount < projects.length),
  };
}
