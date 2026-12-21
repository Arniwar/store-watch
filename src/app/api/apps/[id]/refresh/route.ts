import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { refresh } from "@/services/watchdog";

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return new Response(null, { status: 401 });
  const result = await refresh((await params).id, session.user.id);
  return result ? Response.json(result) : new Response(null, { status: 404 });
}
