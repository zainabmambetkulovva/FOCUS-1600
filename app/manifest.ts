import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "FOCUS 1600",
    short_name: "FOCUS",
    description: "Дисциплина, SAT 1600 и путь к Senior C++",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#08090D",
    theme_color: "#08090D",
    lang: "ru",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Фокус-таймер", url: "/focus", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Словарь", url: "/study/vocab", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
