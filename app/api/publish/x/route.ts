import { publish } from "../../../../lib/x.ts";

export const dynamic = "force-dynamic";
export const POST = (req: Request) => publish(req);
