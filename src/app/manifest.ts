import type { MetadataRoute } from "next";
import { institute } from "@/server/institute";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: institute.name,
    short_name: institute.shortName,
    description: institute.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: institute.themeColor,
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Search", url: "/search" }, { name: "Add publication or project", url: "/add" }, { name: "My page", url: "/me" }],
  };
}
