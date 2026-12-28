/**
 * X API pay-per-use rates published at
 * https://docs.x.com/x-api/getting-started/pricing (checked 2026-12-26).
 * X states that prices can change and that current rates live in the
 * Developer Console, so the UI labels this as an estimate.
 */
export const X_PRICING = {
  post: 0.015,
  postWithLink: 0.2,
  currency: "USD",
  checked: "2026-12-26",
  source: "https://docs.x.com/x-api/getting-started/pricing",
} as const;

export function hasLink(text: string) {
  return /https?:\/\/\S+/i.test(text);
}

export function xCostEstimate(parts: string[]) {
  const perPost = parts.map((part) =>
    hasLink(part) ? X_PRICING.postWithLink : X_PRICING.post,
  );
  const withLink = perPost.filter(
    (cost) => cost === X_PRICING.postWithLink,
  ).length;
  const total = perPost.reduce((sum, cost) => sum + cost, 0);
  return {
    posts: parts.length,
    withLink,
    perPost,
    total: Math.round(total * 1e6) / 1e6,
  };
}

export function formatUsd(value: number) {
  return "$" + value.toFixed(3);
}
