import { Suspense } from "react";
import { workspaceForPage } from "@/lib/workspace";
import { popularTechnologies } from "@/lib/topics";
import type { Metadata } from "next";

import { SpeakerFinderClient } from "@/components/discovery/speaker-finder-client";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Find speakers",
  description: "Find London builders for a topic, with public project evidence to support each speaker shortlist.",
  pathname: "/speakers",
});

export default function Page() {
  return <section className="mx-auto w-full max-w-[76rem] px-4 py-8 sm:px-5">
    <Suspense fallback={<p role="status">Loading the archive…</p>}><Discovery /></Suspense>
  </section>;
}

async function Discovery() {
  const [local, topics] = await Promise.all([workspaceForPage(), popularTechnologies()]);
  return <SpeakerFinderClient local={local} topics={topics} />;
}
