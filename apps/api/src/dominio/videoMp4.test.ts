import { describe, expect, it } from "vitest";
import { crearCaja, crearMp4 } from "../pruebas/crearMp4.js";
import {
  leerDuracionMp4,
  TAMANO_MAXIMO_VIDEO_BYTES,
  validarVideoMp4,
  VideoDemasiadoGrandeError,
  VideoInvalidoError
} from "./videoMp4.js";

describe("leerDuracionMp4", () => {
  it("lee moov/mvhd al inicio del archivo", () => {
    expect(leerDuracionMp4(crearMp4({ duracion: 4200 }))).toBe(4200);
    expect(leerDuracionMp4(crearMp4({ duracion: 90000, escala: 30000 }))).toBe(
      3000
    );
  });

  it("lee moov/mvhd al final del archivo, después de los datos", () => {
    expect(
      leerDuracionMp4(crearMp4({ duracion: 4200, moovAlFinal: true }))
    ).toBe(4200);
  });

  it("lee la versión de 64 bits de mvhd, al inicio y al final", () => {
    for (const moovAlFinal of [false, true]) {
      expect(
        leerDuracionMp4(
          crearMp4({ duracion: 7500, mvhd64Bits: true, moovAlFinal })
        )
      ).toBe(7500);
    }
  });

  it("salta una caja con el tamaño en 64 bits antes de moov", () => {
    expect(
      leerDuracionMp4(
        crearMp4({
          duracion: 7500,
          mdat64Bits: true,
          moovAlFinal: true,
          mvhd64Bits: true
        })
      )
    ).toBe(7500);
  });

  it("acepta una última caja de tamaño 0, que llega hasta el final", () => {
    const video = crearMp4({ duracion: 2000 });
    const inicioMdat = video.indexOf("mdat", 0, "latin1") - 4;
    video.writeUInt32BE(0, inicioMdat);
    expect(leerDuracionMp4(video)).toBe(2000);
  });

  it("usa mehd cuando el MP4 está fragmentado y mvhd no trae duración", () => {
    expect(
      leerDuracionMp4(crearMp4({ duracion: 0, duracionFragmentada: 6000 }))
    ).toBe(6000);
  });

  it("lee el contenido aunque sea una vista de un búfer más grande", () => {
    const video = crearMp4({ duracion: 1234 });
    const grande = Buffer.concat([Buffer.alloc(10), video, Buffer.alloc(10)]);
    expect(leerDuracionMp4(grande.subarray(10, 10 + video.length))).toBe(1234);
  });

  it("rechaza archivos que no son un MP4 con video", () => {
    const casos: Uint8Array[] = [
      new Uint8Array(),
      Buffer.from("no"),
      Buffer.from("esto no es un video, aunque se llame hola.mp4"),
      crearCaja("ftyp", Buffer.from("isom")),
      crearMp4({ marca: "qt  " }),
      crearMp4({ tipoPista: "soun" }),
      crearMp4().subarray(0, 100),
      crearMp4().subarray(20),
      // mvhd incompleto
      Buffer.concat([
        crearCaja("ftyp", Buffer.from("isom")),
        crearCaja(
          "moov",
          crearCaja("mvhd", Buffer.alloc(4)),
          crearCaja(
            "trak",
            crearCaja(
              "mdia",
              crearCaja("hdlr", Buffer.alloc(8), Buffer.from("vide"))
            )
          )
        )
      ]),
      // Tamaño en 64 bits sin los 8 bytes que lo contienen
      Buffer.from([0, 0, 0, 1, 0x66, 0x74, 0x79, 0x70])
    ];

    for (const caso of casos) {
      expect(() => leerDuracionMp4(caso)).toThrow(VideoInvalidoError);
    }
  });

  it("rechaza un MP4 sin duración o con duración desconocida", () => {
    const casos = [
      crearMp4({ duracion: 0 }),
      crearMp4({ escala: 0 }),
      crearMp4({ duracion: 0xffffffff })
    ];
    for (const caso of casos) {
      expect(() => leerDuracionMp4(caso)).toThrow(
        "No se pudo leer la duración del video"
      );
    }
  });
});

describe("validarVideoMp4 (HU-05: MP4 de hasta 5 MB y 15 s)", () => {
  it("acepta exactamente 5 MB y 15 s", () => {
    const video = crearMp4({
      duracion: 15000,
      tamanoTotal: TAMANO_MAXIMO_VIDEO_BYTES
    });
    expect(video.length).toBe(5 * 1024 * 1024);
    expect(validarVideoMp4(video)).toBe(15000);
  });

  it("rechaza un byte más de 5 MB", () => {
    expect(() =>
      validarVideoMp4(crearMp4({ tamanoTotal: TAMANO_MAXIMO_VIDEO_BYTES + 1 }))
    ).toThrow(VideoDemasiadoGrandeError);
  });

  it("rechaza más de 15 s, con moov al inicio o al final y en 32 o 64 bits", () => {
    for (const moovAlFinal of [false, true]) {
      for (const mvhd64Bits of [false, true]) {
        expect(() =>
          validarVideoMp4(
            crearMp4({ duracion: 15001, moovAlFinal, mvhd64Bits })
          )
        ).toThrow("El video no puede durar más de 15 segundos");
      }
    }
  });

  it("no redondea hacia abajo una duración apenas mayor a 15 s", () => {
    expect(() =>
      validarVideoMp4(crearMp4({ duracion: 1350001, escala: 90000 }))
    ).toThrow(VideoInvalidoError);
  });
});
