-- AlterTable
ALTER TABLE "Species" ADD COLUMN     "ebirdCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Species_ebirdCode_key" ON "Species"("ebirdCode");

