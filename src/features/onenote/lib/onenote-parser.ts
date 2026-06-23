export function decodeHtmlEntities(value: string): string {
  return value
    .replaceAll("&nbsp;", " ")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replace(/&#(\d+);/g, (_match, code) => {
      const parsed = Number.parseInt(code, 10);
      return Number.isNaN(parsed) ? "" : String.fromCodePoint(parsed);
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => {
      const parsed = Number.parseInt(code, 16);
      return Number.isNaN(parsed) ? "" : String.fromCodePoint(parsed);
    });
}

export function extractPlainTextFromOneNoteHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<head[\s\S]*?<\/head>/gi, "")
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<(br|hr)\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|section|article|li|ul|ol|h1|h2|h3|h4|h5|h6|tr)>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "- ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim()
  );
}

export function trimDuplicatedTitleFromContent(content: string, title: string): string {
  if (!content) {
    return content;
  }

  const normalizedTitle = title.trim().toLocaleLowerCase();
  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return "";
  }

  if (lines[0].toLocaleLowerCase() === normalizedTitle) {
    return lines.slice(1).join("\n").trim();
  }

  return content;
}

export function buildSimpleOneNotePageHtml(title: string): string {
  const safeTitle = escapeHtml(title);
  const createdAt = new Date().toISOString();

  return [
    "<!DOCTYPE html>",
    "<html>",
    "<head>",
    `  <title>${safeTitle}</title>`,
    `  <meta name="created" content="${createdAt}" />`,
    "</head>",
    "<body>",
    `  <h1>${safeTitle}</h1>`,
    "  <p>New page created from Workspace.AI.</p>",
    "</body>",
    "</html>",
  ].join("\n");
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildOneNoteBodyHtmlFromPlainText(content: string): string {
  const normalizedContent = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  if (!normalizedContent.trim()) {
    return "<div><p><br /></p></div>";
  }

  const paragraphs = normalizedContent
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const lines = block
        .split("\n")
        .map((line) => escapeHtml(line.trim()))
        .join("<br />");

      return `<p>${lines || "<br />"}</p>`;
    })
    .join("");

  return `<div>${paragraphs}</div>`;
}
