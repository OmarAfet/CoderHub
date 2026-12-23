import type { Metadata } from "next";
import { findFolder } from "@/components/folder-listing";
import { seo } from "./ar";
import {
  appName,
  basePath,
  getPageImageUrl,
  getPageMarkdownUrl,
  homeUrl,
  indexable,
  siteUrl,
} from "./shared";
import { source } from "./source";

// Search metadata for every page, built from the front matter and the folder
// path, so an import of new challenges needs no extra work. Same design as
// ctf-writeups/lib/seo.ts (user, 2026-12-23). A page without an accepted
// solution stays noindex. `date` is CoderHub's own date, not our publication
// day, so no article date is published.

type Page = NonNullable<ReturnType<typeof source.getPage>>;

const absoluteUrl = (path: string) =>
  `${siteUrl}${basePath}${path === "/" ? "" : path}`;

// The personal site describes the owner under this id (its home page JSON-LD).
const person = {
  "@type": "Person",
  "@id": `${homeUrl}/#person`,
  name: "Omar Afet",
  url: homeUrl,
};
const website = {
  "@type": "WebSite",
  "@id": `${absoluteUrl("/")}#website`,
  name: appName,
  url: absoluteUrl("/"),
  inLanguage: "ar",
  publisher: person,
};

/** Cut at a word so the text fits a search snippet. */
function fit(text: string, max = 160): string {
  const s = text.replace(/[`*]/g, "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s،؛:.(]+$/, "")}…`;
}

const isFolder = (page: Page) =>
  findFolder(source.getPageTree(), page.url) !== undefined;

const trail = (page: Page): Page[] =>
  page.slugs
    .map((_, i) => source.getPage(page.slugs.slice(0, i + 1)))
    .filter((p) => p !== undefined);

/** The first real sentence of the problem text (not a heading or a label). */
const problem = (page: Page) =>
  page.data.structuredData.contents.find(
    (c) => c.content.length >= 40 && /[\u0600-\u06FF]/.test(c.content),
  )?.content;

function describe(page: Page) {
  const { data } = page;
  if (!isFolder(page)) {
    const languages = data.languages ?? [];
    const solved = data.status === "solved";
    const [section, name] = page.slugs;
    const activity =
      section === "activities"
        ? source.getPage([section, name])?.data.title
        : undefined;
    const facts = [
      seo.challenge(data.level, data.points, activity),
      solved && seo.solution(languages),
    ].filter(Boolean);
    return {
      kind: "challenge" as const,
      index: solved,
      title: solved
        ? seo.solvedTitle(data.title, languages, activity)
        : seo.openTitle(data.title),
      description: fit(`${facts.join("، ")}. ${problem(page) ?? ""}`),
    };
  }

  const solved = source
    .getPages()
    .filter(
      (p) =>
        p.data.status === "solved" &&
        (page.url === "/" || p.url.startsWith(`${page.url}/`)),
    );
  // One solution per language, as the home page counts them.
  const n = solved.reduce((sum, p) => sum + (p.data.languages?.length ?? 0), 0);
  // Python first, as on the challenge pages.
  const languages = [
    ...new Set(solved.flatMap((p) => p.data.languages ?? [])),
  ].sort((a, b) => Number(b === "Python") - Number(a === "Python"));
  const [section, name] = page.slugs;
  const text = !section
    ? [seo.homeTitle(languages), seo.homeDescription(n, languages)]
    : section === "challenges"
      ? [
          seo.challengesTitle(name),
          seo.challengesDescription(n, languages, name),
        ]
      : name
        ? [
            seo.activityTitle(data.title),
            seo.activityDescription(n, data.title, languages),
          ]
        : [seo.activitiesTitle, seo.activitiesDescription(n, languages)];
  return {
    kind: section ? ("folder" as const) : ("home" as const),
    index: n > 0,
    title: text[0],
    description: fit(text[1]),
  };
}

export function pageMetadata(page: Page): Metadata {
  const { kind, index, title, description } = describe(page);
  const url = absoluteUrl(page.url);
  const image = {
    url: getPageImageUrl(page).url,
    width: 1200,
    height: 630,
    alt: title,
  };
  const shared = {
    title,
    description,
    url,
    siteName: appName,
    locale: "ar_SA",
    images: [image],
  };
  return {
    title: kind === "home" ? { absolute: title } : title,
    description,
    authors: [{ name: "Omar Afet", url: homeUrl }],
    alternates: {
      canonical: url,
      types: { "text/markdown": getPageMarkdownUrl(page).url },
    },
    robots:
      indexable && index
        ? {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
          }
        : { index: false, follow: true },
    openGraph:
      kind === "challenge"
        ? {
            ...shared,
            type: "article",
            authors: [homeUrl],
            tags: [
              "CoderHub",
              ...(page.data.languages ?? []),
              ...(page.data.tags ?? []),
            ],
          }
        : { ...shared, type: "website" },
    twitter: {
      card: "summary_large_image",
      creator: "@OmarAfet",
      title,
      description,
      images: [image],
    },
  };
}

/** schema.org graph of a page: breadcrumbs, plus the article or the listing. */
export function pageJsonLd(page: Page) {
  const { kind, index, title, description } = describe(page);
  const url = absoluteUrl(page.url);
  const graph: object[] = [website];
  if (kind !== "home") {
    const home = { name: appName, url: absoluteUrl("/") };
    const crumbs = trail(page).map((p) => ({
      name: p.data.title,
      url: absoluteUrl(p.url),
    }));
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [home, ...crumbs].map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        item: c.url,
      })),
    });
  }
  if (kind === "challenge" && index) {
    graph.push({
      "@type": "TechArticle",
      "@id": `${url}#article`,
      headline: title,
      description,
      url,
      mainEntityOfPage: url,
      image: absoluteUrl(getPageImageUrl(page).url),
      inLanguage: "ar",
      author: person,
      publisher: person,
      isPartOf: { "@id": website["@id"] },
      keywords: [...(page.data.languages ?? []), ...(page.data.tags ?? [])],
    });
  }
  if (kind === "folder") {
    graph.push({
      "@type": "CollectionPage",
      "@id": `${url}#page`,
      name: title,
      description,
      url,
      inLanguage: "ar",
      isPartOf: { "@id": website["@id"] },
      author: person,
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

/** Pages for the sitemap: only those that search engines may index. */
export const indexedPages = () =>
  indexable
    ? source
        .getPages()
        .filter((page) => describe(page).index)
        .map((page) => ({ url: absoluteUrl(page.url) }))
    : [];
