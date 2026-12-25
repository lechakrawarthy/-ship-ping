import { configured } from "../../lib/sarvam";
import Studio from "./studio";
import "./studio.css";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const demo = (await searchParams).demo === "1";
  return <Studio key={String(demo)} demo={demo} live={!demo && configured()} />;
}
