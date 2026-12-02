-- AlterTable
ALTER TABLE "Album" ADD COLUMN     "passwordHash" TEXT;

-- AlterTable
ALTER TABLE "Photo" ADD COLUMN     "onHomepage" BOOLEAN NOT NULL DEFAULT false;
