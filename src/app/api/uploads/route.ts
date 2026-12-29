import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { gigs } from "@/lib/db/schema";
import { saveUpload, type UploadKind } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_KINDS = new Set<UploadKind>(["ID_DOC", "PROFILE_PHOTO", "PROOF_PHOTO"]);

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (user.role !== "WORKER") {
    return NextResponse.json({ error: "Worker access required" }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const kind = String(formData.get("kind") ?? "") as UploadKind;
  const gigId = String(formData.get("gigId") ?? "") || null;
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file" }, { status: 400 });
  if (!UPLOAD_KINDS.has(kind)) {
    return NextResponse.json({ error: "Invalid upload type" }, { status: 400 });
  }

  if (kind === "PROOF_PHOTO") {
    if (!gigId) return NextResponse.json({ error: "Gig required" }, { status: 400 });
    const gig = db.select().from(gigs).where(eq(gigs.id, gigId)).get();
    if (!gig || gig.workerId !== user.id || gig.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "You cannot upload proof for this gig" }, { status: 403 });
    }
  } else if (gigId) {
    // Profile and ID uploads are not gig-specific; reject misleading URLs rather
    // than creating ambiguous ownership rows.
    return NextResponse.json({ error: "This upload type does not accept a gig" }, { status: 400 });
  }

  const result = await saveUpload({ file, ownerId: user.id, kind, gigId });
  if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 400 });
  return NextResponse.json({ url: result.url });
}
