import { status } from "../../../../../lib/linkedin.ts";

export const dynamic = "force-dynamic";
export const GET = (req: Request) => status(req);
