import { resumePendingExports } from "@/lib/export/run";
import { resumePendingPhotos } from "@/lib/images/process";

// Pick up photos and PDF exports that were mid-way when the server last stopped.
resumePendingPhotos().catch((err) => console.error("[process] could not resume pending photos", err));
resumePendingExports().catch((err) => console.error("[export] could not resume pending exports", err));
