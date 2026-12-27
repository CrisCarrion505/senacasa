import { describe, expect, it } from "vitest";
import {
  DemasiadosIntentosError,
  DURACION_BLOQUEO_MINUTOS,
  DURACION_BLOQUEO_MS,
  estaBloqueado,
  MAX_INTENTOS_FALLIDOS,
  normalizarCorreoBloqueo,
  registrarIntentoFallido,
  RegistroIntentosLogin,
  segundosRestantesBloqueo,
  VENTANA_INTENTOS_MINUTOS,
  VENTANA_INTENTOS_MS
} from "./bloqueoLogin.js";

describe("dominio/bloqueoLogin", () => {
  it("normaliza el correo y mantiene las constantes de 5 intentos en 15 min", () => {
    expect(MAX_INTENTOS_FALLIDOS).toBe(5);
    expect(VENTANA_INTENTOS_MINUTOS).toBe(15);
    expect(VENTANA_INTENTOS_MS).toBe(15 * 60 * 1000);
    expect(DURACION_BLOQUEO_MINUTOS).toBe(15);
    expect(DURACION_BLOQUEO_MS).toBe(15 * 60 * 1000);
    expect(normalizarCorreoBloqueo("  ANA@UEEC.EDU.EC  ")).toBe(
      "ana@ueec.edu.ec"
    );
  });

  it("bloquea al quinto intento fallido dentro de 15 minutos", () => {
    const base = new Date("2026-12-27T10:00:00.000Z");
    let registro: RegistroIntentosLogin | null = null;

    for (let i = 0; i < 4; i += 1) {
      const momento = new Date(base.getTime() + i * 60_000);
      const res = registrarIntentoFallido(
        registro,
        "Docente@UEEC.edu.ec",
        momento
      );
      expect(res.bloqueado).toBe(false);
      expect(res.segundosRestantes).toBe(0);
      expect(res.registro.intentosFallidos).toHaveLength(i + 1);
      expect(res.registro.bloqueadoHasta).toBeNull();
      registro = res.registro;
    }

    const quintoMomento = new Date(base.getTime() + 4 * 60_000);
    const resBloqueo = registrarIntentoFallido(
      registro,
      "docente@ueec.edu.ec",
      quintoMomento
    );

    expect(resBloqueo.bloqueado).toBe(true);
    expect(resBloqueo.segundosRestantes).toBe(900);
    expect(resBloqueo.registro.intentosFallidos).toEqual([]);
    expect(resBloqueo.registro.bloqueadoHasta).toBe("2026-12-27T10:19:00.000Z");
  });

  it("descarta intentos anteriores a la ventana deslizante de 15 minutos", () => {
    const inicio = new Date("2026-12-27T10:00:00.000Z");
    let registro: RegistroIntentosLogin | null = null;

    // 1 intento a las 10:00
    registro = registrarIntentoFallido(
      registro,
      "a@ueec.edu.ec",
      inicio
    ).registro;

    // 3 intentos a las 10:10
    const diezMin = new Date("2026-12-27T10:10:00.000Z");
    for (let i = 0; i < 3; i += 1) {
      registro = registrarIntentoFallido(
        registro,
        "a@ueec.edu.ec",
        diezMin
      ).registro;
    }

    // A las 10:15:00 el intento de las 10:00 ya salió de la ventana de 15 min
    const quinceMin = new Date("2026-12-27T10:15:00.000Z");
    const res = registrarIntentoFallido(registro, "a@ueec.edu.ec", quinceMin);

    expect(res.bloqueado).toBe(false);
    expect(res.registro.intentosFallidos).toHaveLength(4);
  });

  it("evalúa estado y segundos restantes de bloqueo, y reinicia tras expirar", () => {
    expect(estaBloqueado(null)).toBe(false);
    expect(segundosRestantesBloqueo(null)).toBe(0);

    const registroBloqueado: RegistroIntentosLogin = {
      correo: "a@ueec.edu.ec",
      intentosFallidos: [],
      bloqueadoHasta: "2026-12-27T10:15:00.000Z"
    };

    expect(
      estaBloqueado(registroBloqueado, new Date("2026-12-27T10:14:59.100Z"))
    ).toBe(true);
    expect(
      segundosRestantesBloqueo(
        registroBloqueado,
        new Date("2026-12-27T10:14:59.100Z")
      )
    ).toBe(1);

    const alExpirar = new Date("2026-12-27T10:15:00.000Z");
    expect(estaBloqueado(registroBloqueado, alExpirar)).toBe(false);
    expect(segundosRestantesBloqueo(registroBloqueado, alExpirar)).toBe(0);

    // Nuevo intento fallido tras expirar el bloqueo empieza desde 1
    const nuevoIntento = registrarIntentoFallido(
      registroBloqueado,
      "a@ueec.edu.ec",
      alExpirar
    );
    expect(nuevoIntento.bloqueado).toBe(false);
    expect(nuevoIntento.registro.intentosFallidos).toHaveLength(1);
    expect(nuevoIntento.registro.bloqueadoHasta).toBeNull();

    const errorMinimo = new DemasiadosIntentosError(0);
    expect(errorMinimo.segundosRestantes).toBe(1);
    expect(errorMinimo.message).toBe(
      "Demasiados intentos fallidos. Intenta nuevamente más tarde"
    );
  });
});
