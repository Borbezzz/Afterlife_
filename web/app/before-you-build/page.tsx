import { Suspense } from "react";
import { workspaceForPage } from "@/lib/workspace";
import { popularTechnologies } from "@/lib/topics";
import type { Metadata } from "next";

import { BeforeYouBuildClient } from "@/components/discovery/before-you-build-client";
import { pageMetadata } from "@/lib/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Before you build",
  description: "Explore related London hackathon projects before you start building, and find the people who have already tried the idea.",
  pathname: "/before-you-build",
});

export default function Page() {
  return <section className="mx-auto w-full max-w-[76rem] px-4 py-8 sm:px-5">
    <Suspense fallback={<p role="status">Loading the archive…</p>}><Discovery /></Suspense>
  </section>;
}

async function Discovery() {
  const [local, topics] = await Promise.all([workspaceForPage(), popularTechnologies()]);
  return <BeforeYouBuildClient local={local} topics={topics} />;
}
