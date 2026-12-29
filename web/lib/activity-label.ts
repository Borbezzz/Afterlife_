import type { Liveness } from "./data";

// These describe the import's activity signal, never GitHub's archive flag.
export const activityLabel: Record<Liveness, string> = {
  alive: "Active",
  dormant: "Dormant",
  dead: "Inactive",
  unknown: "Unverified",
};
