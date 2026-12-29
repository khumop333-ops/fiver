"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { UploadKind } from "@/lib/uploads";

interface FileUploadProps {
  name: string;
  label: string;
  kind: UploadKind;
  gigId?: string;
  accept?: string;
  existingUrl?: string | null;
  hint?: string;
}

/** Uploads to a private API route and stores only the resulting private URL in the form. */
export function FileUpload({
  name,
  label,
  kind,
  gigId,
  accept = "image/jpeg,image/png,image/webp",
  existingUrl,
  hint,
}: FileUploadProps) {
  const [url, setUrl] = useState(existingUrl ?? "");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setPending(true);
    setFileName(file.name);
    const data = new FormData();
    data.append("file", file);
    data.append("kind", kind);
    if (gigId) data.append("gigId", gigId);
    try {
      const response = await fetch("/api/uploads", { method: "POST", body: data });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) {
        setError(result.error ?? "Upload failed");
        setUrl("");
      } else {
        setUrl(result.url);
      }
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} type="file" accept={accept} onChange={onChange} disabled={pending} />
      <input type="hidden" name={name} value={url} readOnly />
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      {pending ? <p className="text-xs text-muted">Uploading privately…</p> : null}
      {fileName && url ? <p className="text-xs text-teal">{fileName} uploaded</p> : null}
      {error ? <p role="alert" className="text-xs text-crimson">{error}</p> : null}
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="text-xs font-medium text-ink hover:underline">
          View uploaded file
        </a>
      ) : null}
    </div>
  );
}
