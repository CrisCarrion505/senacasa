-- AlterTable
ALTER TABLE "lecciones" ADD COLUMN "nombre" VARCHAR(100),
ADD COLUMN "nombre_normalizado" VARCHAR(100);

-- Las lecciones que ya existen se llaman "Lección 1", "Lección 2"... según su orden
UPDATE "lecciones"
SET "nombre" = 'Lección ' || "orden",
    "nombre_normalizado" = 'lección ' || "orden"
WHERE "nombre" IS NULL;

-- AlterTable
ALTER TABLE "lecciones" ALTER COLUMN "nombre" SET NOT NULL,
ALTER COLUMN "nombre_normalizado" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "lecciones_unidad_id_nombre_normalizado_key" ON "lecciones"("unidad_id", "nombre_normalizado");
