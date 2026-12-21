import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return NextResponse.json({ error: "Acceso no autorizado" }, { status: 401 });
  }

  try {
    const { id } = await params;

    await prisma.observedApp.delete({
      where: { 
        id,
        userId: session.user.id
      }
    });

    return NextResponse.json({ success: true });
  } catch {
    console.error("Delete app API error");
    return NextResponse.json({ error: "No se ha podido eliminar la aplicación" }, { status: 500 });
  }
}
