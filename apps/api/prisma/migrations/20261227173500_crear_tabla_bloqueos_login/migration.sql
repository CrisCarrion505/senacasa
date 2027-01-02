-- CreateTable
CREATE TABLE "bloqueos_login" (
    "correo" VARCHAR(254) NOT NULL,
    "intentos_fallidos" TIMESTAMP(3)[],
    "bloqueado_hasta" TIMESTAMP(3),
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bloqueos_login_pkey" PRIMARY KEY ("correo")
);

-- CreateIndex
CREATE INDEX "bloqueos_login_bloqueado_hasta_idx" ON "bloqueos_login"("bloqueado_hasta");
