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
    <html lang="en">
      <body>
        <OfflineRoot>{children}</OfflineRoot>
      </body>
    </html>
  );
}
