import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BLECA AI",
    short_name: "BLECA",
    description: "Learn. Build. Get mentored. Get certified.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f6f4ef",
    theme_color: "#155a44",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
