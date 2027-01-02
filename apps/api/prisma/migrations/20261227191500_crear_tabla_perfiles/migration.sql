-- CreateTable
CREATE TABLE "perfiles" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "apodo" VARCHAR(30) NOT NULL,
    "apodo_normalizado" VARCHAR(30) NOT NULL,
    "avatar" VARCHAR(50) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "perfiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "perfiles_usuario_id_apodo_normalizado_key" ON "perfiles"("usuario_id", "apodo_normalizado");

-- CreateIndex
CREATE INDEX "perfiles_usuario_id_idx" ON "perfiles"("usuario_id");

-- AddForeignKey
ALTER TABLE "perfiles" ADD CONSTRAINT "perfiles_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
