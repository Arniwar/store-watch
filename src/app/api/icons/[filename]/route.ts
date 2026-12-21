import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;
    
    // Security check: prevent directory traversal
    if (!/^[a-zA-Z0-9._-]+\.(png|jpe?g)$/.test(filename)) {
      return new NextResponse("Nombre de archivo no válido", { status: 400 });
    }

    const publicDir = path.join(process.cwd(), "public", "icons");
    const filePath = path.join(publicDir, filename);

    if (!fs.existsSync(filePath)) {
      return new NextResponse("Icono no encontrado", { status: 404 });
    }

    const fileBuffer = fs.readFileSync(filePath);
    
    // Determine content type
    let contentType = "image/png";
    if (filename.endsWith(".jpg") || filename.endsWith(".jpeg")) {
      contentType = "image/jpeg";
    }

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    console.error("Error serving icon");
    return new NextResponse("Error interno del servidor", { status: 500 });
  }
}
