import { Uploader } from "./Uploader";

export default function UploadPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Upload</h1>
      <p className="text-sm text-neutral-400">
        Photos go straight to storage, then get sorted by the date they were taken. If a photo has no
        capture date in its metadata, the file&apos;s date is used.
      </p>
      <Uploader />
    </div>
  );
}
