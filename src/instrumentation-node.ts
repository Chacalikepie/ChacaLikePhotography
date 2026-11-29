import { resumePendingPhotos } from "@/lib/images/process";

// Pick up photos that were mid-processing when the server last stopped.
resumePendingPhotos().catch((err) => console.error("[process] could not resume pending photos", err));
