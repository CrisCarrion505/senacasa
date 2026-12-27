import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { PoliticaBloqueoLogin } from "../dominio/bloqueoLogin.js";
import { LARGO_MAXIMO_CORREO } from "../dominio/cuenta.js";
import {
  hashearContrasena,
  verificarContrasena as verificarContrasenaPorDefecto
} from "../dominio/seguridadContrasena.js";
import { proveedorTokenSesionPorDefecto } from "../dominio/seguridadSesion.js";
import {
  aUsuarioAutenticado,
  crearEntidadSesion,
  CredencialesInvalidasError,
  CuentaDesactivadaError,
  DURACION_SESION_MS,
  estaSesionExpirada,
  LectorCuentaAutenticacion,
  ProveedorTokenSesion,
  RepositorioSesion,
  SesionNoValidaError,
  UsuarioAutenticado,
  VerificadorContrasena
} from "../dominio/sesion.js";

// Hash ficticio calculado en memoria al iniciar para igualar tiempos cuando el correo no existe.
const HASH_FICTICIO_TIMING = hashearContrasena(randomBytes(16).toString("hex"));

export const esquemaIniciarSesion = z.object({
  correo: z
    .string({ error: "El correo es obligatorio" })
    .trim()
    .min(1, "El correo es obligatorio")
    .max(
      LARGO_MAXIMO_CORREO,
      `El correo no puede superar los ${LARGO_MAXIMO_CORREO} caracteres`
    )
    .transform((correo) => correo.toLowerCase()),
  contrasena: z
    .string({ error: "La contraseña es obligatoria" })
    .min(1, "La contraseña es obligatoria")
});

export interface ResultadoIniciarSesion {
  token: string;
  expiraEn: string;
  duracionMs: number;
  usuario: UsuarioAutenticado;
}

export interface OpcionesAutenticacionServicio {
  generarId?: () => string;
  proveedorToken?: ProveedorTokenSesion;
  verificarContrasena?: VerificadorContrasena;
  ahora?: () => Date;
  duracionSesionMs?: number;
  politicaBloqueo?: PoliticaBloqueoLogin;
}

export class AutenticacionServicio {
  private readonly generarId: () => string;
  private readonly proveedorToken: ProveedorTokenSesion;
  private readonly verificarContrasena: VerificadorContrasena;
  private readonly ahora: () => Date;
  private readonly duracionSesionMs: number;
  private readonly politicaBloqueo?: PoliticaBloqueoLogin;

  constructor(
    private readonly lectorCuenta: LectorCuentaAutenticacion,
    private readonly repositorioSesion: RepositorioSesion,
    opciones: OpcionesAutenticacionServicio = {}
  ) {
    this.generarId = opciones.generarId ?? (() => randomUUID());
    this.proveedorToken =
      opciones.proveedorToken ?? proveedorTokenSesionPorDefecto;
    this.verificarContrasena =
      opciones.verificarContrasena ?? verificarContrasenaPorDefecto;
    this.ahora = opciones.ahora ?? (() => new Date());
    this.duracionSesionMs = opciones.duracionSesionMs ?? DURACION_SESION_MS;
    this.politicaBloqueo = opciones.politicaBloqueo;
  }

  async iniciarSesion(entrada: unknown): Promise<ResultadoIniciarSesion> {
    const datos = esquemaIniciarSesion.parse(entrada);
    const ahora = this.ahora();

    await this.politicaBloqueo?.verificarPermitido(datos.correo, ahora);

    const cuenta = await this.lectorCuenta.obtenerPorCorreo(datos.correo);

    if (!cuenta) {
      this.verificarContrasena(datos.contrasena, HASH_FICTICIO_TIMING);
      await this.politicaBloqueo?.registrarFallo(datos.correo, ahora);
      throw new CredencialesInvalidasError();
    }

    const contrasenaValida = this.verificarContrasena(
      datos.contrasena,
      cuenta.contrasenaHash
    );
    if (!contrasenaValida) {
      await this.politicaBloqueo?.registrarFallo(datos.correo, ahora);
      throw new CredencialesInvalidasError();
    }

    if (!cuenta.activa) {
      throw new CuentaDesactivadaError();
    }

    await this.politicaBloqueo?.limpiar(datos.correo);

    const token = this.proveedorToken.generarToken();
    const tokenHash = this.proveedorToken.hashearToken(token);
    const sesion = crearEntidadSesion(
      this.generarId(),
      tokenHash,
      cuenta.id,
      ahora,
      this.duracionSesionMs
    );

    await this.repositorioSesion.crear(sesion);

    return {
      token,
      expiraEn: sesion.expiraEn,
      duracionMs: this.duracionSesionMs,
      usuario: aUsuarioAutenticado(cuenta)
    };
  }

  async obtenerUsuarioAutenticado(
    token: string | undefined
  ): Promise<UsuarioAutenticado> {
    const tokenLimpio = token?.trim();
    if (!tokenLimpio) {
      throw new SesionNoValidaError();
    }

    const tokenHash = this.proveedorToken.hashearToken(tokenLimpio);
    const sesion = await this.repositorioSesion.obtenerPorTokenHash(tokenHash);
    if (!sesion) {
      throw new SesionNoValidaError();
    }

    if (estaSesionExpirada(sesion, this.ahora())) {
      await this.repositorioSesion.eliminarPorTokenHash(tokenHash);
      throw new SesionNoValidaError();
    }

    const cuenta = await this.lectorCuenta.obtenerPorId(sesion.usuarioId);
    if (!cuenta || !cuenta.activa) {
      await this.repositorioSesion.eliminarPorTokenHash(tokenHash);
      throw new SesionNoValidaError();
    }

    return aUsuarioAutenticado(cuenta);
  }

  async cerrarSesion(token: string | undefined): Promise<void> {
    const tokenLimpio = token?.trim();
    if (!tokenLimpio) {
      return;
    }

    const tokenHash = this.proveedorToken.hashearToken(tokenLimpio);
    await this.repositorioSesion.eliminarPorTokenHash(tokenHash);
  }
}
