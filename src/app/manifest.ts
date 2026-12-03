// Lets phones save the site to the home screen with the Chapters of a Life
// icon (Android uses this; iPhones use src/app/apple-icon.png).
// The browser tab icon is src/app/icon.png (and favicon.ico for older browsers).
import type { MetadataRoute } from "next";
import { businessName } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: businessName,
    short_name: businessName,
    description: "Personalised memorial books.",
    start_url: "/",
    display: "browser",
    background_color: "#f8f6f1",
    theme_color: "#f8f6f1",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
