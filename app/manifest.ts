import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "BILIORA",
    short_name: "BILIORA",
    description: "Подготовка к ОРТ, SAT и языкам вместе с Лори",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#EEF0FF",
    theme_color: "#EEF0FF",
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
