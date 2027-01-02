-- CreateEnum
CREATE TYPE "EstadoSena" AS ENUM ('BORRADOR', 'VALIDADA', 'PUBLICADA', 'OCULTA');

-- CreateTable
CREATE TABLE "unidades" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "nombre_normalizado" VARCHAR(100) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "senas" (
    "id" UUID NOT NULL,
    "unidad_id" UUID NOT NULL,
    "palabra" VARCHAR(60) NOT NULL,
    "palabra_normalizada" VARCHAR(60) NOT NULL,
    "descripcion" VARCHAR(300) NOT NULL,
    "estado" "EstadoSena" NOT NULL DEFAULT 'BORRADOR',
    "video_archivo" VARCHAR(50) NOT NULL,
    "video_tamano_bytes" INTEGER NOT NULL,
    "video_duracion_ms" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "senas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "unidades_nombre_normalizado_key" ON "unidades"("nombre_normalizado");

-- CreateIndex
CREATE UNIQUE INDEX "senas_video_archivo_key" ON "senas"("video_archivo");

-- CreateIndex
CREATE UNIQUE INDEX "senas_unidad_id_palabra_normalizada_key" ON "senas"("unidad_id", "palabra_normalizada");

-- AddForeignKey
ALTER TABLE "senas" ADD CONSTRAINT "senas_unidad_id_fkey" FOREIGN KEY ("unidad_id") REFERENCES "unidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
