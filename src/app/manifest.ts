import type { MetadataRoute } from "next";

/** Lets phones add Baseline+ to the Home Screen, which iPhones need before they allow reminders. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/home",
    name: "Baseline+",
    short_name: "Baseline+",
    description: "Fitness tracking for chronic illness.",
    start_url: "/home",
    display: "standalone",
    background_color: "#f5f7f6",
    theme_color: "#0f3d2e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
