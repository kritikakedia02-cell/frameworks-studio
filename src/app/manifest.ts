import type { MetadataRoute } from "next";

/** Lets a browser install INHALT: its own icon and window, opening on the Command screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/studio",
    name: "INHALT",
    short_name: "INHALT",
    description: "Production software for video studios",
    start_url: "/studio",
    display: "standalone",
    background_color: "#f5f0e7",
    theme_color: "#f5f0e7",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
