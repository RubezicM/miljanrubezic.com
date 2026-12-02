import type { MetadataRoute } from "next";

const baseUrl = (
  process.env.NEXT_PUBLIC_BASE_URL || "https://miljanrubezic.com"
).replace(/\/+$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
