-- AlterTable
ALTER TABLE "unidades" ADD COLUMN "orden" INTEGER;

-- Numera las unidades que ya existen por fecha de creación
UPDATE "unidades" AS u
SET "orden" = n."orden"
FROM (
    SELECT "id", ROW_NUMBER() OVER (ORDER BY "creado_en", "id") AS "orden"
    FROM "unidades"
) AS n
WHERE u."id" = n."id";

-- AlterTable
ALTER TABLE "unidades" ALTER COLUMN "orden" SET NOT NULL;

-- CreateTable
CREATE TABLE "lecciones" (
    "id" UUID NOT NULL,
    "unidad_id" UUID NOT NULL,
    "orden" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lecciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lecciones_senas" (
    "leccion_id" UUID NOT NULL,
    "sena_id" UUID NOT NULL,
    "posicion" INTEGER NOT NULL,

    CONSTRAINT "lecciones_senas_pkey" PRIMARY KEY ("leccion_id","sena_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "unidades_orden_key" ON "unidades"("orden");

-- CreateIndex
CREATE UNIQUE INDEX "lecciones_unidad_id_orden_key" ON "lecciones"("unidad_id", "orden");

-- CreateIndex
CREATE UNIQUE INDEX "lecciones_senas_leccion_id_posicion_key" ON "lecciones_senas"("leccion_id", "posicion");

-- AddForeignKey
ALTER TABLE "lecciones" ADD CONSTRAINT "lecciones_unidad_id_fkey" FOREIGN KEY ("unidad_id") REFERENCES "unidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lecciones_senas" ADD CONSTRAINT "lecciones_senas_leccion_id_fkey" FOREIGN KEY ("leccion_id") REFERENCES "lecciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lecciones_senas" ADD CONSTRAINT "lecciones_senas_sena_id_fkey" FOREIGN KEY ("sena_id") REFERENCES "senas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
