import { PhotoImageClient, type PhotoImageProps } from "./PhotoImageClient";

/**
 * Responsive photo (see PhotoImageClient). Pages usually hand over a whole PublicPhoto, with
 * its EXIF, caption and dates; this passes on only what the image needs. On a server page
 * that keeps the rest out of the data sent to the browser (the Wildlife page has a photo per
 * species). No "use client" here, so it runs on the server there and in the browser when a
 * client component uses it.
 */
export function PhotoImage({ photo, ...rest }: PhotoImageProps) {
  const { alt, sources, placeholder, width, height } = photo;
  return <PhotoImageClient photo={{ alt, sources, placeholder, width, height }} {...rest} />;
}
