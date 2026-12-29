import { Suspense } from "react";
import { workspaceForPage } from "@/lib/workspace";
import Image from "next/image";
import Link from "next/link";

import { NavLinks, SiteNav } from "@/components/shell/site-nav";

/** App shell header: wordmark and routes through the public project archive. */
export function SiteHeader() {
  return (
    <header className="afterlife-header">
      <div className="afterlife-header-inner">
        <Link href="/explore" className="afterlife-wordmark">
          <Image
            src="/brand/logo.svg"
            alt="Afterlife"
            width={298}
            height={72}
            loading="eager"
            className="inline-block h-7 w-auto object-contain object-left align-middle"
          />
          <span>Hackathon archive</span>
        </Link>
        <Suspense fallback={<NavLinks />}><WorkspaceNav /></Suspense>
      </div>
    </header>
  );
}


async function WorkspaceNav() {
  return <SiteNav local={await workspaceForPage()} />;
}
