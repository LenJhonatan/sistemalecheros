-- AlterTable
ALTER TABLE "Cliente" ADD COLUMN     "dni" VARCHAR(12);

-- CreateIndex
CREATE INDEX "Cliente_dni_idx" ON "Cliente"("dni");
