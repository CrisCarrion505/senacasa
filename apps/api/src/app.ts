import express, { Express } from "express";
import { AutenticacionServicio } from "./aplicacion/autenticacionServicio.js";
import { ConsentimientoServicio } from "./aplicacion/consentimientoServicio.js";
import { ControladorBloqueoLogin } from "./aplicacion/controladorBloqueoLogin.js";
import { CuentaServicio } from "./aplicacion/cuentaServicio.js";
import { GrupoServicio } from "./aplicacion/grupoServicio.js";
import { LeccionServicio } from "./aplicacion/leccionServicio.js";
import { PerfilServicio } from "./aplicacion/perfilServicio.js";
import { SenaServicio } from "./aplicacion/senaServicio.js";
import { UnidadServicio } from "./aplicacion/unidadServicio.js";
import { RepositorioBloqueoLogin } from "./dominio/bloqueoLogin.js";
import { RepositorioCuenta } from "./dominio/cuenta.js";
import { RepositorioGrupo } from "./dominio/grupo.js";
import { RepositorioLeccion } from "./dominio/leccion.js";
import { RepositorioPerfil } from "./dominio/perfil.js";
import { AlmacenVideos, RepositorioSena } from "./dominio/sena.js";
import { RepositorioSesion } from "./dominio/sesion.js";
import { RepositorioUnidad } from "./dominio/unidad.js";
import { AlmacenVideosMemoria } from "./infraestructura/almacenVideosMemoria.js";
import { RepositorioBloqueoLoginMemoria } from "./infraestructura/repositorioBloqueoLoginMemoria.js";
import { RepositorioCuentaMemoria } from "./infraestructura/repositorioCuentaMemoria.js";
import { RepositorioGrupoMemoria } from "./infraestructura/repositorioGrupoMemoria.js";
import { RepositorioLeccionMemoria } from "./infraestructura/repositorioLeccionMemoria.js";
import { RepositorioPerfilMemoria } from "./infraestructura/repositorioPerfilMemoria.js";
import { RepositorioSenaMemoria } from "./infraestructura/repositorioSenaMemoria.js";
import { RepositorioSesionMemoria } from "./infraestructura/repositorioSesionMemoria.js";
import { RepositorioUnidadMemoria } from "./infraestructura/repositorioUnidadMemoria.js";
import { crearRutasAuth } from "./rutas/authRutas.js";
import { crearRutasCuentas } from "./rutas/cuentasRutas.js";
import { crearRutasGrupos } from "./rutas/gruposRutas.js";
import { crearRutasLecciones } from "./rutas/leccionesRutas.js";
import { crearMiddlewareAutorizacion } from "./rutas/middlewareAuth.js";
import { crearRutasPerfiles } from "./rutas/perfilesRutas.js";
import { crearRutasSenas } from "./rutas/senasRutas.js";
import { crearRutasUnidades } from "./rutas/unidadesRutas.js";

/** Comprueba que la base de datos responde; lanza un error si no hay conexión. */
export type VerificarBaseDatos = () => Promise<void>;

export function crearApp(
  repositorioGrupo: RepositorioGrupo = new RepositorioGrupoMemoria(),
  verificarBaseDatos?: VerificarBaseDatos,
  repositorioCuenta: RepositorioCuenta = new RepositorioCuentaMemoria(),
  repositorioSesion: RepositorioSesion = new RepositorioSesionMemoria(),
  repositorioBloqueoLogin: RepositorioBloqueoLogin = new RepositorioBloqueoLoginMemoria(),
  repositorioPerfil: RepositorioPerfil = new RepositorioPerfilMemoria(),
  repositorioSena: RepositorioSena = new RepositorioSenaMemoria(),
  repositorioUnidad: RepositorioUnidad = new RepositorioUnidadMemoria(),
  almacenVideos: AlmacenVideos = new AlmacenVideosMemoria(),
  repositorioLeccion: RepositorioLeccion = new RepositorioLeccionMemoria()
): Express {
  const app = express();
  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    if (!verificarBaseDatos) {
      res.status(200).json({
        estado: "ok",
        mensaje: "API de SeñaCasa funcionando correctamente",
        baseDatos: "no configurada"
      });
      return;
    }

    try {
      await verificarBaseDatos();
      res.status(200).json({
        estado: "ok",
        mensaje: "API de SeñaCasa funcionando correctamente",
        baseDatos: "conectada"
      });
    } catch {
      res.status(503).json({
        estado: "error",
        mensaje: "La API no puede conectarse a la base de datos",
        baseDatos: "sin conexión"
      });
    }
  });

  const politicaBloqueo = new ControladorBloqueoLogin(repositorioBloqueoLogin);

  const autenticacionServicio = new AutenticacionServicio(
    repositorioCuenta,
    repositorioSesion,
    { politicaBloqueo }
  );
  const { requiereRol } = crearMiddlewareAutorizacion(autenticacionServicio);

  const consentimientoServicio = new ConsentimientoServicio(repositorioCuenta);
  app.use(
    "/api/auth",
    crearRutasAuth(autenticacionServicio, {
      consentimiento: {
        servicio: consentimientoServicio,
        requiereRolFamiliar: requiereRol("familiar")
      }
    })
  );

  const grupoServicio = new GrupoServicio(repositorioGrupo);
  app.use(
    "/api/grupos",
    requiereRol("administrador"),
    crearRutasGrupos(grupoServicio)
  );

  const cuentaServicio = new CuentaServicio(repositorioCuenta, {
    revocarSesionesDeUsuario: (usuarioId) =>
      repositorioSesion.eliminarPorUsuarioId(usuarioId),
    limpiarBloqueoPorCorreo: (correo) => politicaBloqueo.limpiar(correo)
  });
  app.use(
    "/api/cuentas",
    requiereRol("administrador"),
    crearRutasCuentas(cuentaServicio)
  );

  const perfilServicio = new PerfilServicio(repositorioPerfil);
  app.use(
    "/api/perfiles",
    requiereRol("familiar"),
    crearRutasPerfiles(perfilServicio)
  );

  const senaServicio = new SenaServicio(
    repositorioSena,
    repositorioUnidad,
    almacenVideos
  );
  app.use(
    "/api/senas",
    requiereRol("administrador"),
    crearRutasSenas(senaServicio)
  );

  const unidadServicio = new UnidadServicio(repositorioUnidad);
  const leccionServicio = new LeccionServicio(
    repositorioLeccion,
    repositorioUnidad,
    repositorioSena
  );
  app.use(
    "/api/unidades",
    requiereRol("administrador"),
    crearRutasUnidades(unidadServicio, leccionServicio)
  );
  app.use(
    "/api/lecciones",
    requiereRol("administrador"),
    crearRutasLecciones(leccionServicio)
  );

  return app;
}
