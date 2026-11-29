import sharp from "sharp";

export const VARIANT_SIZES = { thumb: 400, medium: 1200, large: 2400 } as const;
export type VariantSize = keyof typeof VARIANT_SIZES;

export type GeneratedVariant = {
  size: VariantSize;
  format: "webp" | "avif";
  buffer: Buffer;
  width: number;
  height: number;
};

export type GeneratedImages = {
  width: number; // of the upright original
  height: number;
  placeholder: string; // tiny blurred data URI
  variants: GeneratedVariant[];
};

export const variantKey = (photoId: string, size: VariantSize, format: string) =>
  `variants/${photoId}/${size}.${format}`;

export async function generateImages(input: Buffer): Promise<GeneratedImages> {
  // rotate() with no args applies the EXIF orientation, so every output is upright.
  const base = sharp(input, { failOn: "none" }).rotate();
  const meta = await sharp(input).metadata();
  if (!meta.width || !meta.height) throw new Error("Unreadable image");
  const sideways = (meta.orientation ?? 1) >= 5;
  const width = sideways ? meta.height : meta.width;
  const height = sideways ? meta.width : meta.height;

  const jobs: Array<[VariantSize, "webp" | "avif"]> = [
    ["thumb", "webp"],
    ["medium", "webp"],
    ["large", "webp"],
    ["large", "avif"],
  ];

  const variants = await Promise.all(
    jobs.map(async ([size, format]) => {
      const px = VARIANT_SIZES[size];
      let pipeline = base.clone().resize({ width: px, height: px, fit: "inside", withoutEnlargement: true });
      pipeline = format === "webp" ? pipeline.webp({ quality: 82 }) : pipeline.avif({ quality: 55, effort: 4 });
      const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
      return { size, format, buffer: data, width: info.width, height: info.height };
    }),
  );

  const tiny = await base.clone().resize(16, 16, { fit: "inside" }).blur().webp({ quality: 40 }).toBuffer();

  return {
    width,
    height,
    placeholder: `data:image/webp;base64,${tiny.toString("base64")}`,
    variants,
  };
}
