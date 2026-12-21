import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { validEndpoint } from "@/services/notifications";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return new Response(null, { status: 401 });
  const { endpoint, keys } = (await req.json().catch(() => null)) ?? {};
  if (!validEndpoint(endpoint) || !/^[\w-]{87}$/.test(keys?.p256dh) || !/^[\w-]{22}$/.test(keys?.auth))
    return new Response(null, { status: 400 });
  const userId = session.user.id;
  const data = { p256dh: keys.p256dh, auth: keys.auth };
  const saved = await prisma.$transaction(async (tx) => {
    const current = await tx.notificationSubscription.findUnique({ where: { endpoint } });
    if (current && current.userId !== userId) return false;
    await tx.notificationSubscription.upsert({
      where: { endpoint },
      update: data,
      create: { endpoint, userId, ...data },
    });
    return true;
  });
  return new Response(null, { status: saved ? 204 : 409 });
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return new Response(null, { status: 401 });
  const { endpoint } = (await req.json().catch(() => null)) ?? {};
  if (typeof endpoint !== "string") return new Response(null, { status: 400 });
  await prisma.notificationSubscription.deleteMany({ where: { userId: session.user.id, endpoint } });
  return new Response(null, { status: 204 });
}
