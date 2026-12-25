import { secret } from "./ping.ts";
type FileDiff = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
};
// Use the patch to identify changed symbols without forwarding source lines.
export function summarize(files: FileDiff[]) {
  return files.slice(0, 12).map((file) => {
    const symbols = new Set<string>();
    for (const line of file.patch?.split("\n") ?? []) {
      const match = line.match(
        /^[+-]\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|class|interface|def|fn|type)\s+([\w$]{2,48})\b/,
      );
      if (match && !secret(match[1])) symbols.add(match[1]);
    }
    return {
      path: secret(file.filename) ? "Hidden path" : file.filename.slice(0, 120),
      status: file.status,
      added: file.additions,
      removed: file.deletions,
      symbols: [...symbols].slice(0, 4),
    };
  });
}
export type Evidence = ReturnType<typeof summarize>;
export function context(title: string, files?: Evidence) {
  return [
    title,
    ...(files ?? []).map(
      (f) => f.status + " " + f.path + " " + f.symbols.join(" "),
    ),
  ]
    .join(" | ")
    .slice(0, 600);
}
