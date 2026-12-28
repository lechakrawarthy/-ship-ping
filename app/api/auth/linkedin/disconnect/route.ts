import { disconnect } from "../../../../../lib/linkedin.ts";

export const dynamic = "force-dynamic";
export const POST = (req: Request) => disconnect(req);
