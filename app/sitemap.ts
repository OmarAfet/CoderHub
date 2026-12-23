import type { MetadataRoute } from "next";
import { indexedPages } from "@/lib/seo";

// Served at /coderhub/sitemap.xml. Crawlers read robots.txt only at the
// domain root, so the personal site's robots.txt lists this file.
export const revalidate = false;

export default function sitemap(): MetadataRoute.Sitemap {
  return indexedPages();
}
