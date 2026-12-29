import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getUploadForViewer } from "@/lib/queries";
import { readUpload } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const viewer = await getSession();
  const upload = getUploadForViewer(params.id, viewer);
  if (!upload) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const file = readUpload(upload.storageName);
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": "inline",
      "Cache-Control": upload.kind === "PROFILE_PHOTO" ? "public, max-age=300" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
