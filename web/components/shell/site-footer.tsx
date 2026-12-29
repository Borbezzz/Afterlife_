import { Badge } from "@/components/reui/badge";
import { getDataSource } from "@/lib/data";

export async function SiteFooter() {
  const source = await getDataSource();
  const isSupabase = source === "supabase";
  return <footer className="afterlife-footer"><div className="afterlife-footer-inner"><p>Repository activity reflects the last archive import.</p><Badge variant={isSupabase ? "success-light" : "outline"} size="sm" title={isSupabase ? "Reading from Supabase" : "Reading imported Devpost records."}>{isSupabase ? "Supabase source" : "Devpost snapshot"}</Badge></div></footer>;
}
