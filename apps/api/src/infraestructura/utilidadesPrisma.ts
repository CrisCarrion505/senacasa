const PATRON_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** PostgreSQL falla si recibe un id que no es UUID; se comprueba antes. */
export function esUuid(valor: string): boolean {
  return PATRON_UUID.test(valor);
}

/** P2002: se incumple un índice único. */
export function esErrorUnicoPrisma(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
