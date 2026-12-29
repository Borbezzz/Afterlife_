function csvValue(value: unknown) {
  let text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  // Spreadsheet apps can evaluate cells beginning with formula markers, even
  // when the CSV field is quoted. Prefix an apostrophe after leading controls.
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function archiveCsv(kind: "intros" | "speakers", items: unknown[]) {
  const rows =
    kind === "intros"
      ? [
          ["Subject", "Body", "Project", "Person"],
          ...items.map((item) => {
            const value = item as Record<string, unknown>;
            return [value.subject, value.body, value.projectId, value.personName];
          }),
        ]
      : [
          ["Name", "Projects", "Reasons", "Evidence"],
          ...items.map((item) => {
            const value = item as Record<string, unknown>;
            return [
              value.person && typeof value.person === "object"
                ? (value.person as Record<string, unknown>).name ||
                  (value.person as Record<string, unknown>).devpost_username
                : value.name,
              Array.isArray(value.projects)
                ? value.projects
                    .map((project) =>
                      typeof project === "object" && project ? (project as Record<string, unknown>).title : "",
                    )
                    .join("; ")
                : "",
              Array.isArray(value.reasons) ? value.reasons.join("; ") : "",
              Array.isArray(value.evidence)
                ? value.evidence
                    .map((e) => (typeof e === "object" && e ? (e as Record<string, unknown>).url : ""))
                    .join("; ")
                : "",
            ];
          }),
        ];
  return rows.map((row) => row.map(csvValue).join(",")).join("\n");
}
