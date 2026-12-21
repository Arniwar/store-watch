import { runWatchdog } from "@/services/watchdog";

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret)
    return new Response(null, { status: 401 });
  await runWatchdog();
  return Response.json({ success: true });
}
