import { configured } from "../../lib/sarvam";
import Studio from "./studio";
import "./studio.css";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const mode = (await searchParams).demo;
  const demo = mode === "1" || mode === "proof";
  return (
    <Studio
      key={mode || "real"}
      recorded={mode === "proof"}
      demo={demo}
      live={!demo && configured()}
    />
  );
}
