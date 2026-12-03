-- Travel map pin on albums
ALTER TABLE "Album" ADD COLUMN "mapLat" DOUBLE PRECISION,
ADD COLUMN "mapLng" DOUBLE PRECISION;
