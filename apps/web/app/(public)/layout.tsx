import type { ReactNode } from "react";

import "./public.css";
import { PublicShell } from "./components/public-shell";

/*
 * Public Experience layout: everything unauthenticated shares this frame so
 * Landing → Login → Join feel like one continuous journey. The inline script
 * marks JS availability before first paint; reveal choreography only hides
 * content when that marker is present (see public.css).
 */
export default function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: "document.documentElement.setAttribute('data-public-js','')",
        }}
      />
      <PublicShell>{children}</PublicShell>
    </>
  );
}
