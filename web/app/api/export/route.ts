import { localWorkspaceDenied } from "@/lib/local-access";
import { body, jsonError } from "@/lib/intelligence/http";
import { safeLog } from "@/lib/intelligence";
import { archiveCsv } from "@/lib/export";
export async function POST(request: Request) {
  const denied = localWorkspaceDenied(request);
  if (denied) return denied;
  try {
    const input = await body(request);
    const kind = input.kind === "speakers" || input.kind === "intros" ? input.kind : null;
    if (!kind || !Array.isArray(input.items) || input.items.length > 200)
      throw new Error("Provide up to 200 speakers or intros to export");
    const content = archiveCsv(kind, input.items);
    await safeLog("export.csv", "ok", { kind, count: input.items.length }, { kind });
    return new Response(content, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="afterlife-${kind}.csv"`,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
