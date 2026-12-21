import fs from "node:fs";
import path from "node:path";
import { ROOT, ensureDir } from "./lib/load.mjs";
import { SITE_BASE } from "./lib/site.mjs";

function parseFrontMatter(raw) {
  if (!raw.startsWith("---\n")) return { meta: {}, body: raw };
  const end = raw.indexOf("\n---\n", 4);
  if (end === -1) return { meta: {}, body: raw };
  const meta = {};
  for (const line of raw.slice(4, end).split("\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return { meta, body: raw.slice(end + 5).trim() };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function inline(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[(.+?)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>');
}

export function markdownToHtml(markdown) {
  const lines = markdown.split("\n");
  const html = [];
  let list = false;

  const closeList = () => {
    if (list) {
      html.push("</ul>");
      list = false;
    }
  };

  for (const line of lines) {
    if (line.startsWith("## ")) {
      closeList();
      html.push(`<h2>${inline(line.slice(3))}</h2>`);
    } else if (line.startsWith("# ")) {
      closeList();
      html.push(`<h1>${inline(line.slice(2))}</h1>`);
    } else if (line.startsWith("- ")) {
      if (!list) {
        html.push("<ul>");
        list = true;
      }
      html.push(`<li>${inline(line.slice(2))}</li>`);
    } else if (line.trim() === "") {
      closeList();
    } else {
      closeList();
      html.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return html.join("\n");
}

function pageShell({ title, description, body, base = "..", canonicalPath }) {
  const canonical = `${SITE_BASE}${canonicalPath}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · ClearClaim</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(title)} · ClearClaim">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <link rel="icon" href="${base}/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${base}/css/styles.css">
  <link rel="alternate" type="application/rss+xml" title="ClearClaim newsletter" href="${base}/feed.xml">
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="${base}/index.html">
        <span class="brand-mark" aria-hidden="true">Cc</span>
        <span>
          <strong>ClearClaim</strong>
          <em>Compare billing partners with confidence.</em>
        </span>
      </a>
      <nav class="nav" aria-label="Primary">
        <a href="${base}/index.html">Directory</a>
        <a href="${base}/match.html">Match</a>
        <a href="${base}/compare.html">Compare</a>
        <a href="${base}/calculator.html">Calculator</a>
        <a href="${base}/toolkit.html">Toolkit</a>
        <a href="${base}/benchmarks.html">Benchmarks</a>
        <a href="${base}/methodology.html">Methodology</a>
        <a href="${base}/newsletter/index.html" aria-current="page">Newsletter</a>
      </nav>
    </div>
  </header>
  <main id="main" class="wrap prose">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="wrap">
      <p>ClearClaim is an independent comparison service, not legal, medical, or financial advice. Do not submit patient information.</p>
    </div>
  </footer>
</body>
</html>
`;
}

export function loadPosts(dir = path.join(ROOT, "newsletter")) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => {
      const raw = fs.readFileSync(path.join(dir, name), "utf8");
      const { meta, body } = parseFrontMatter(raw);
      return {
        file: name,
        title: meta.title || name.replace(/\.md$/, ""),
        date: meta.date || "1970-01-01",
        slug: meta.slug || name.replace(/\.md$/, ""),
        summary: meta.summary || "",
        body,
        html: markdownToHtml(body),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function buildNewsletter(siteDir = path.join(ROOT, "site")) {
  const posts = loadPosts();
  const newsletterDir = path.join(siteDir, "newsletter");
  fs.mkdirSync(newsletterDir, { recursive: true });

  const listItems = posts
    .map(
      (post) => `<article class="note-card">
        <p class="eyebrow">${escapeHtml(post.date)}</p>
        <h2><a href="./${escapeHtml(post.slug)}.html">${escapeHtml(post.title)}</a></h2>
        <p>${escapeHtml(post.summary)}</p>
      </article>`
    )
    .join("\n");

  fs.writeFileSync(
    path.join(newsletterDir, "index.html"),
    pageShell({
      title: "Newsletter",
      description: "ClearClaim notes for treatment facility operators.",
      canonicalPath: "/newsletter/index.html",
      body: `<p class="eyebrow">Notes for operators</p>
      <h1>ClearClaim newsletter</h1>
      <p>Short, practical notes on comparing behavioral health billing companies. No patient information is collected here.</p>
      <div class="note-list">${listItems || "<p>No posts yet.</p>"}</div>`,
    })
  );

  for (const post of posts) {
    fs.writeFileSync(
      path.join(newsletterDir, `${post.slug}.html`),
      pageShell({
        title: post.title,
        description: post.summary,
        canonicalPath: `/newsletter/${post.slug}.html`,
        body: `<p class="eyebrow">${escapeHtml(post.date)}</p>
        <h1>${escapeHtml(post.title)}</h1>
        <p class="lede">${escapeHtml(post.summary)}</p>
        ${post.html}
        <p><a href="./index.html">Back to newsletter</a></p>`,
      })
    );
  }

  const items = posts
    .map(
      (post) => `    <item>
      <title>${escapeHtml(post.title)}</title>
      <link>${SITE_BASE}/newsletter/${escapeHtml(post.slug)}.html</link>
      <guid>${SITE_BASE}/newsletter/${escapeHtml(post.slug)}.html</guid>
      <pubDate>${new Date(`${post.date}T12:00:00Z`).toUTCString()}</pubDate>
      <description>${escapeHtml(post.summary)}</description>
    </item>`
    )
    .join("\n");

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>ClearClaim newsletter</title>
    <link>${SITE_BASE}/newsletter/</link>
    <description>Independent notes on comparing behavioral health billing companies.</description>
${items}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(siteDir, "feed.xml"), feed);
  return posts;
}

function main() {
  ensureDir("site");
  const posts = buildNewsletter();
  console.log(`Built newsletter HTML and RSS for ${posts.length} post(s).`);
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isDirect) main();
