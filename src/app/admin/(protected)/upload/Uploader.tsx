"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";

const ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/tiff", "image/avif"];
const PARALLEL_UPLOADS = 3;

type Status = "queued" | "hashing" | "uploading" | "saving" | "done" | "duplicate" | "error";
type Item = { id: string; file: File; status: Status; progress: number; error?: string };

async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function putWithProgress(url: string, file: File, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Storage returned ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("Network error (is storage running and CORS allowed?)"));
    xhr.send(file);
  });
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json;
}

export function Uploader() {
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (id: string, patch: Partial<Item>) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const uploadOne = useCallback(async (item: Item) => {
    const { file } = item;
    try {
      update(item.id, { status: "hashing" });
      const hash = await sha256Hex(file);

      const presign = await postJson("/api/uploads/presign", {
        filename: file.name, contentType: file.type, size: file.size, hash,
      });
      if (presign.duplicate) return update(item.id, { status: "duplicate", progress: 1 });

      update(item.id, { status: "uploading" });
      await putWithProgress(presign.url, file, (p) => update(item.id, { progress: p }));

      update(item.id, { status: "saving", progress: 1 });
      const done = await postJson("/api/uploads/complete", {
        key: presign.key, filename: file.name, contentType: file.type, hash,
        lastModified: file.lastModified, tzOffsetMinutes: new Date().getTimezoneOffset(),
      });
      update(item.id, { status: done.duplicate ? "duplicate" : "done" });
    } catch (e) {
      update(item.id, { status: "error", error: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      const fresh: Item[] = [];
      const rejected: Item[] = [];
      for (const file of Array.from(files)) {
        const it: Item = { id: crypto.randomUUID(), file, status: "queued", progress: 0 };
        if (ACCEPT.includes(file.type)) fresh.push(it);
        else rejected.push({ ...it, status: "error", error: "Unsupported file type (use JPEG, PNG, WebP, TIFF or AVIF)" });
      }
      setItems((prev) => [...fresh, ...rejected, ...prev]);

      // Simple worker pool: PARALLEL_UPLOADS files in flight at a time.
      const queue = [...fresh];
      await Promise.all(
        Array.from({ length: Math.min(PARALLEL_UPLOADS, queue.length) }, async () => {
          for (let it = queue.shift(); it; it = queue.shift()) await uploadOne(it);
        }),
      );
    },
    [uploadOne],
  );

  const counts = items.reduce<Record<string, number>>((acc, it) => ((acc[it.status] = (acc[it.status] ?? 0) + 1), acc), {});

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition ${
          dragging ? "border-white bg-neutral-800" : "border-neutral-700 hover:border-neutral-500"
        }`}
      >
        <p className="text-lg">Drop photos here, or click to choose</p>
        <p className="text-sm text-neutral-400">JPEG, PNG, WebP, TIFF or AVIF, up to 200MB each</p>
        <input
          ref={inputRef} type="file" multiple accept={ACCEPT.join(",")} hidden
          onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }}
        />
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-400">
          <span>{counts.done ?? 0} uploaded</span>
          {counts.duplicate ? <span>{counts.duplicate} already in library</span> : null}
          {counts.error ? <span className="text-red-400">{counts.error} failed</span> : null}
          <Link href="/admin/library" className="ml-auto text-white underline">Go to library</Link>
        </div>
      )}

      <ul className="divide-y divide-neutral-800 rounded-xl border border-neutral-800">
        {items.map((it) => (
          <li key={it.id} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{it.file.name}</span>
            <span className="w-28 text-right text-neutral-400">{label(it)}</span>
            <div className="h-1.5 w-full overflow-hidden rounded bg-neutral-800 sm:w-40">
              <div
                className={`h-full ${it.status === "error" ? "bg-red-500" : it.status === "duplicate" ? "bg-amber-500" : "bg-white"}`}
                style={{ width: `${Math.round(it.progress * 100)}%` }}
              />
            </div>
            {it.error && <p className="w-full text-xs text-red-400">{it.error}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function label(it: Item) {
  switch (it.status) {
    case "uploading": return `${Math.round(it.progress * 100)}%`;
    case "duplicate": return "Already uploaded";
    case "saving": return "Saving…";
    case "hashing": return "Reading…";
    case "done": return "Done";
    case "error": return "Failed";
    default: return "Waiting";
  }
}
