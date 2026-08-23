import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@ambla/ui/foundations.css";
import "./styles.css";
import { OfflineRoot } from "./offline-root";

export const metadata: Metadata = {
  description: "Turn your travel ideas, bookings and preferences into a trip that actually works.",
  title: "ambla — Travel better, not faster",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    // suppressHydrationWarning: the public experience marks JS availability on
    // <html> before hydration (see app/(public)/layout.tsx).
    <html lang="en" suppressHydrationWarning>
      <body>
        <OfflineRoot>{children}</OfflineRoot>
      </body>
    </html>
  );
}
