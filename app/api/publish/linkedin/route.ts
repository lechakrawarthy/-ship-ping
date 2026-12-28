import { publish } from "../../../../lib/linkedin.ts";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return publish(req);
}
