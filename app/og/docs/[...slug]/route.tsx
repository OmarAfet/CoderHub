import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { basePath, getPageImageUrl, siteUrl } from "@/lib/shared";
import { source } from "@/lib/source";

export const revalidate = false;

// The OG renderer cannot shape Arabic yet ("lookupType: 5 - substFormat: 3 is
// not yet supported" at build time, seen in ctf-writeups), so the card uses
// Latin text. Most titles are Arabic, so the first lines of the solution make
// each card different.
const latin = (s?: string) =>
  s && /^[\t\u0020-\u024F]*$/.test(s) ? s : undefined;
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

// Same hues as the difficulty badges of ctf-writeups.
const accents: Record<string, string> = {
  easy: "#4ade80",
  medium: "#fbbf24",
  hard: "#f87171",
};

function codeLines(markdown: string): string[] {
  const code = markdown
    .split("## الحل")
    .at(-1)
    ?.match(/```[^\n]*\n([\s\S]*?)```/)?.[1];
  const lines = (code ?? "")
    .split("\n")
    .filter((l) => l.trim() && latin(l) !== undefined)
    .slice(0, 6)
    // No-break spaces keep the indentation.
    .map((l) =>
      (l.length > 58 ? `${l.slice(0, 57)}…` : l)
        .replace(/\t/g, "    ")
        .replace(/ /g, "\u00A0"),
    );
  return lines;
}

function Chip({ text, color }: { text: string; color: string }) {
  return (
    <div
      style={{
        display: "flex",
        padding: "8px 22px",
        borderRadius: 999,
        border: `2px solid ${color}66`,
        backgroundColor: `${color}1a`,
        color,
        fontSize: 30,
      }}
    >
      {text}
    </div>
  );
}

export async function GET(
  _req: Request,
  { params }: RouteContext<"/og/docs/[...slug]">,
) {
  const { slug } = await params;
  const page = source.getPage(slug.slice(0, -1));
  if (!page) notFound();

  const { level, points, languages, status } = page.data;
  const accent = accents[level ?? page.slugs.at(-1) ?? ""] ?? "#60a5fa";
  const folderLevel = accents[page.slugs.at(-1) ?? ""] && page.slugs.at(-1);
  const title =
    latin(page.data.title) ??
    (level
      ? `${capital(level)} challenge`
      : folderLevel
        ? `${capital(folderLevel)} challenges`
        : "Challenge solutions");
  const code =
    status === "solved" ? codeLines(await page.data.getText("processed")) : [];

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: 64,
        color: "#fafafa",
        backgroundColor: "#0a0a0a",
        backgroundImage: `radial-gradient(circle at 100% 0%, ${accent}40, transparent 55%)`,
        borderBottom: `14px solid ${accent}`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <div
          style={{
            display: "flex",
            fontSize: code.length ? 60 : 104,
            letterSpacing: -2,
          }}
        >
          {code.length ? title : `CoderHub: ${title}`}
        </div>
      </div>
      {code.length > 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: "24px 32px",
            borderRadius: 20,
            border: "2px solid #262626",
            backgroundColor: "#141414",
            color: "#d4d4d4",
            fontSize: 28,
            lineHeight: 1.4,
          }}
        >
          {code.map((line, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static image
            <div key={i} style={{ display: "flex" }}>
              {line}
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {level && <Chip text={capital(level)} color={accent} />}
        {points !== undefined && (
          <Chip text={`${points} pts`} color="#e5e5e5" />
        )}
        {languages?.map((l) => (
          <Chip key={l} text={l} color="#e5e5e5" />
        ))}
        <div
          style={{
            display: "flex",
            marginLeft: "auto",
            fontSize: 28,
            color: "#a3a3a3",
          }}
        >
          {`${siteUrl.replace("https://", "")}${basePath}`}
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}

export function generateStaticParams() {
  return source.getPages().map((page) => ({
    lang: page.locale,
    slug: getPageImageUrl(page).segments,
  }));
}
