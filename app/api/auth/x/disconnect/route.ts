import { disconnect } from "../../../../../lib/x.ts";

export const dynamic = "force-dynamic";
export const POST = (req: Request) => disconnect(req);
