import { status } from "../../../../../lib/x.ts";

export const dynamic = "force-dynamic";
export const GET = (req: Request) => status(req);
