// Client-safe photo shape shared by server pages and client components.

export type ImageSource = { src: string; width: number; height: number };

export type PhotoExif = {
  cameraMake: string | null;
  cameraModel: string | null;
  lens: string | null;
  focalLength: number | null;
  aperture: number | null;
  shutter: string | null;
  iso: number | null;
};

export type PublicPhoto = {
  id: string;
  title: string | null;
  caption: string | null;
  alt: string;
  width: number;
  height: number;
  placeholder: string | null;
  takenAt: string; // ISO, wall-clock-as-UTC
  sources: ImageSource[]; // smallest → largest
  exif: PhotoExif;
};
