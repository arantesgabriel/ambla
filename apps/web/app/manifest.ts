import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: "#faf7f2",
    description:
      "Turn your travel ideas, bookings and preferences into a trip that actually works.",
    display: "standalone",
    icons: [
      {
        sizes: "any",
        src: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    name: "ambla",
    short_name: "ambla",
    start_url: "/",
    theme_color: "#b84e35",
  };
}
