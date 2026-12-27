import twitter from "twitter-text";
import { fromMarkdown } from "mdast-util-from-markdown";
import { required } from "./ping.ts";

export const platforms = ["LinkedIn", "X", "X thread", "Threads"] as const;
export type Platform = (typeof platforms)[number];

export const LIMITS = {
  LinkedIn: 3000,
  X: 280,
  "X thread": 280,
  Threads: 500,
} as const;

/** Publish routes accept at most this many parts in one chain. */
export const MAX_PARTS = 25;

const parseTweet = twitter.parseTweet;

export type Measure = {
  length: number;
  limit: number;
  ok: boolean;
  valid: boolean;
  /** True when the text is non-empty and within the limit but the API would reject it. */
  invalidCharacters?: boolean;
};

/** LinkedIn's limit is counted in characters as people see them (code points). */
export function linkedInLength(text: string) {
  return Array.from(text).length;
}

/** X weighted length and validity, via the official twitter-text parser. */
export function xMeasure(text: string): Measure {
  const parsed = parseTweet(text);
  const limit = LIMITS.X;
  const nonEmpty = text.trim().length > 0;
  return {
    length: parsed.weightedLength,
    limit,
    ok: nonEmpty && parsed.valid && parsed.weightedLength <= limit,
    valid: parsed.weightedLength <= limit,
    invalidCharacters:
      nonEmpty && parsed.weightedLength <= limit && !parsed.valid,
  };
}

const encoder = new TextEncoder();
const graphemes =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;
// Extended pictographs cover most emoji; VS16 and the keycap mark catch
// sequences such as 1️⃣ that combine an ASCII digit with emoji marks.
const EMOJI = /\p{Extended_Pictographic}|\p{Emoji_Presentation}|\uFE0F|\u20E3/u;

/**
 * Threads limits a text post to 500 characters, counting emoji as their UTF-8
 * byte length. Other graphemes count as one. This is a best-effort local
 * counter that mirrors the documented rule without a network round trip.
 */
export function threadsLength(text: string) {
  let count = 0;
  const pieces = graphemes
    ? Array.from(graphemes.segment(text), (part) => part.segment)
    : Array.from(text);
  for (const piece of pieces)
    count += EMOJI.test(piece) ? encoder.encode(piece).length : 1;
  return count;
}

export function measure(platform: Platform, text: string): Measure {
  if (platform === "LinkedIn") {
    const length = linkedInLength(text);
    return {
      length,
      limit: LIMITS.LinkedIn,
      ok: text.trim().length > 0 && length <= LIMITS.LinkedIn,
      valid: length <= LIMITS.LinkedIn,
    };
  }
  if (platform === "Threads") {
    const length = threadsLength(text);
    return {
      length,
      limit: LIMITS.Threads,
      ok: text.trim().length > 0 && length <= LIMITS.Threads,
      valid: length <= LIMITS.Threads,
    };
  }
  return xMeasure(text);
}

type MarkdownNode = {
  type: string;
  value?: string;
  url?: string;
  alt?: string | null;
  identifier?: string;
  children?: MarkdownNode[];
};

/** Render Markdown as plain text while retaining link destinations. */
function plainText(text: string) {
  const root = fromMarkdown(text);
  const definitions = new Map<string, string>();
  for (const node of root.children) {
    if (node.type === "definition") definitions.set(node.identifier, node.url);
  }
  function render(node: MarkdownNode): string {
    const children = node.children ?? [];
    const inline = () => children.map(render).join("");
    switch (node.type) {
      case "root":
      case "blockquote":
        return children.map(render).filter(Boolean).join("\n\n");
      case "list":
        return children.map((child) => "- " + render(child)).join("\n");
      case "listItem":
        return children.map(render).filter(Boolean).join("\n");
      case "link":
      case "linkReference": {
        const label = inline();
        const url = node.url ?? definitions.get(node.identifier ?? "");
        return url && label !== url ? [label, url].filter(Boolean).join(" ") : label;
      }
      case "image":
      case "imageReference":
        return node.alt ?? "";
      case "definition":
      case "html":
      case "thematicBreak":
        return "";
      case "break":
        return "\n";
      case "text":
      case "inlineCode":
      case "code":
        return node.value ?? "";
      default:
        return inline();
    }
  }
  return render(root).trim();
}

function takeRequiredTags(plain: string) {
  const present: string[] = [];
  let rest = plain;
  for (const tag of required) {
    const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Tags only count when they are a whole token (the same rule as checkTags).
    const match = rest.match(
      new RegExp("(^|[\\s(\\[{])" + escaped + "(?=$|[\\s)\\]},.;:!?])"),
    );
    if (!match || match.index === undefined) continue;
    present.push(tag);
    rest =
      rest.slice(0, match.index) +
      match[1] +
      rest.slice(match.index + match[0].length);
  }
  rest = rest
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return { present, rest };
}

function sections(plain: string) {
  const { present, rest } = takeRequiredTags(plain);
  // The studio writes "## Related commits" as its own paragraph. A user may
  // have typed the heading without the hashes, so accept either after cleanup.
  const marker = /(?:^|\n)Related commits[ \t]*(?:\n+|$)/;
  const found = rest.match(marker);
  let body = rest;
  let commits = "";
  if (found && found.index !== undefined) {
    body = rest.slice(0, found.index).trim();
    commits = rest
      .slice(found.index + found[0].length)
      .replace(/^-\s+/gm, "")
      .trim();
  }
  const withoutTags = [body, commits ? "Related commits\n" + commits : ""]
    .filter(Boolean)
    .join("\n\n");
  const footer = present.join(" ");
  return { withoutTags, footer, commits, body, present };
}

type Budget = (text: string, limit: number) => boolean;

const xBudget: Budget = (text, limit) => {
  const parsed = parseTweet(text);
  return parsed.valid && parsed.weightedLength <= limit;
};
const threadsBudget: Budget = (text, limit) => threadsLength(text) <= limit;

/**
 * Split body text into chunks that fit `limit - reserved` (reserving room for
 * a "12/25 " chain prefix), then attach the footer (event tags) to the end.
 * If everything fits in one post, no prefix is added.
 */
function splitChain(body: string, footer: string, limit: number, fits: Budget) {
  const whole = [body, footer].filter(Boolean).join("\n\n");
  if (!whole) return [""];
  if (fits(whole, limit)) return [whole];

  // "25/25 " is six characters in every supported format.
  const reserved = 6;
  const budget = limit - reserved;
  const chunks: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };

  const addWord = (word: string) => {
    const candidate = current ? current + " " + word : word;
    if (fits(candidate, budget)) {
      current = candidate;
      return;
    }
    if (current) pushCurrent();
    if (fits(word, budget)) {
      current = word;
      return;
    }
    // A single token longer than a whole post: break at grapheme boundaries.
    const pieces = graphemes
      ? Array.from(graphemes.segment(word), (part) => part.segment)
      : Array.from(word);
    let piece = "";
    for (const unit of pieces) {
      const next = piece + unit;
      if (piece && !fits(next, budget)) {
        chunks.push(piece);
        piece = unit;
      } else {
        piece = next;
      }
    }
    current = piece;
  };

  const addParagraph = (paragraph: string) => {
    const clean = paragraph.replace(/\s+/g, " ").trim();
    if (!clean) return;
    const candidate = current ? current + "\n\n" + clean : clean;
    if (fits(candidate, budget)) {
      current = candidate;
      return;
    }
    if (current) pushCurrent();
    if (fits(clean, budget)) {
      current = clean;
      return;
    }
    for (const word of clean.split(" ")) addWord(word);
  };

  for (const paragraph of body.split(/\n{2,}/)) addParagraph(paragraph);

  if (footer) {
    const withFooter = current ? current + "\n\n" + footer : footer;
    if (current && fits(withFooter, budget)) current = withFooter;
    else if (fits(footer, budget)) {
      if (current) pushCurrent();
      current = footer;
    } else {
      if (current) pushCurrent();
      for (const word of footer.split(/\s+/)) addWord(word);
    }
  }
  pushCurrent();

  if (chunks.length <= 1) return chunks.length ? chunks : [""];
  return chunks.map((chunk, index) => index + 1 + "/" + chunks.length + " " + chunk);
}

/**
 * Turn the studio draft into clean text for each network.
 *
 * - LinkedIn keeps everything in one plain-text post (3,000 character limit).
 * - X is a single post using X's weighted count (usually over the limit,
 *   which the UI shows honestly); "X thread" is split into numbered replies.
 * - Threads is split into a numbered chain of 500-character posts.
 *
 * Event tags move to the end so they are never lost when a draft is split;
 * related commits stay in every variant.
 */
export function variants(text: string, platform: Platform) {
  const plain = plainText(text);
  const { withoutTags, footer } = sections(plain);
  if (platform === "LinkedIn" || platform === "X") {
    const joined = [withoutTags, footer].filter(Boolean).join("\n\n");
    return [joined];
  }
  if (platform === "X thread")
    return splitChain(withoutTags, footer, LIMITS["X thread"], xBudget);
  return splitChain(withoutTags, footer, LIMITS.Threads, threadsBudget);
}
