// Parse a whole file before committing any cards, including quoted newlines.
export function notes(source) {
  let text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (text.includes("\0")) throw Error("Choose a UTF-8 text file.");
  const headers = new Map();
  while (/^#[\w -]+:/.test(text)) {
    const line = text.split("\n", 1)[0],
      colon = line.indexOf(":");
    headers.set(
      line.slice(1, colon).toLowerCase(),
      line.slice(colon + 1).trim(),
    );
    text = text.slice(line.length + 1);
  }
  const separators = new Map([
    ["tab", "\t"],
    ["comma", ","],
    ["semicolon", ";"],
    ["pipe", "|"],
  ]);
  // Detect delimiters outside quotes, including a multiline first field.
  let first = "", inQuotes = false;
  for (const ch of text.trimStart()) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch === "\n") break;
    else if (!inQuotes) first += ch;
  }
  const explicit = headers.get("separator")?.toLowerCase();
  const sep = explicit
    ? separators.get(explicit)
    : first.includes("\t")
      ? "\t"
      : first.includes(";") && !first.includes(",")
        ? ";"
        : ",";
  if (!sep)
    throw Error(
      "Unsupported separator. Export as tab-separated or comma-separated text.",
    );
  const rows = [];
  let field = "",
    quoted = false,
    after = false,
    row = [];
  text += "\n";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        after = true;
      }
    } else if (ch === sep || ch === "\n") {
      row.push(field);
      field = "";
      after = false;
      if (ch === "\n") {
        if (row.some((f) => f.trim())) rows.push(row);
        row = [];
      }
    } else if (after) {
      if (ch.trim())
        throw Error(
          "Unexpected text after a quote in row " + (rows.length + 1),
        );
    } else if (ch === '"' && !field) quoted = true;
    else field += ch;
  }
  if (quoted)
    throw Error("A quote is missing at the end of row " + (rows.length + 1));
  if (
    rows[0]?.[0].trim().toLowerCase() === "front" &&
    rows[0][1]?.trim().toLowerCase() === "back"
  )
    rows.shift();
  if (!rows.length) throw Error("This file has no cards.");
  const tags = Number(headers.get("tags column"));
  if (headers.has("tags column") && (!Number.isInteger(tags) || tags < 1))
    throw Error("The tags column must be a positive column number.");
  const html = headers.get("html")?.toLowerCase() === "true";
  function plain(value) {
    if (!html) return value;
    // No parsing as a live document. Discard formatting and keep plain text.
    return value
      .replace(/<br\s*\/?>|<\/(?:p|div)>/gi, "\n")
      .replace(/<[^>]*>/g, "")
      .replace(
        /&(amp|lt|gt|quot|nbsp|#39);/g,
        (_, key) =>
          ({ amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'" })[
            key
          ],
      )
      .trim();
  }
  return rows.map((fields, i) => {
    const cols = fields.filter((_, idx) => idx + 1 !== tags);
    if (!cols.length || (tags && tags > fields.length))
      throw Error("Check the tags column in entry " + (i + 1) + ".");
    const [a, b = "", kind = ""] = cols;
    const front = plain(a),
      back = plain(b);
    const type = kind.trim().toLowerCase();
    if (cols.length > 3 || !["", "basic", "cloze"].includes(type))
      throw Error(
        "Check entry " +
          (i + 1) +
          ". Use Front, Back and optionally Basic or Cloze.",
      );
    if (
      (html && /<(?:img|audio|video)\b/i.test(a + b)) ||
      /\[sound:/i.test(a + b)
    )
      throw Error(
        "Entry " +
          (i + 1) +
          " references media. Use a text-only export and attach images separately.",
      );
    return {
      front,
      back,
      kind:
        type === "cloze" || (!type && /\{\{[^{}]+\}\}/.test(front))
          ? "Cloze"
          : "Basic",
    };
  });
}
export const fingerprint = (c) =>
  JSON.stringify([c.kind, c.front.trim(), c.back.trim()]);
