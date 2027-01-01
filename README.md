# SeñaCasa

Plataforma web gamificada para el aprendizaje de Lengua de Señas.

## Estructura del proyecto

```text
senacasa/
├── apps/
│   ├── api/                # Backend (Node.js, TypeScript, Express, Zod, Prisma, Vitest)
│   │   ├── prisma/         # Esquema (schema.prisma) y migraciones de la base de datos
│   │   ├── prisma.config.ts
│   │   └── Dockerfile
│   └── web/                # Frontend SPA (React, TypeScript, Vite)
│       ├── Dockerfile
│       └── nginx.conf      # Sirve la SPA y redirige /api/* al backend
├── docker-compose.yml      # Orquestación de db (PostgreSQL) + api + nginx
└── README.md
```

## Requisitos previos

- **Con Docker (recomendado):**
  - [Docker](https://www.docker.com/get-started/) y **Docker Compose** (v2+).
- **En modo local (desarrollo):**
  - [Node.js](https://nodejs.org/) **v22 o superior** (compatible con `^20.19.0 || ^22.13.0 || >=24`).
  - `npm` (incluido con Node.js).

---

## Instalación y ejecución con Docker Compose (recomendado)

1. Clona el repositorio y entra a la carpeta del proyecto:
   ```bash
   git clone https://github.com/CrisCarrion505/senacasa.git
   cd senacasa
   ```

2. Crea tu archivo de variables a partir del ejemplo (solo la primera vez):
   ```bash
   cp .env.example .env    # en PowerShell: copy .env.example .env
   ```
   `docker-compose.yml` no trae contraseñas por defecto: las toma de `.env`, que no se sube al repositorio.

3. Construye y levanta los contenedores (`db`, `api` y `nginx`):
   ```bash
   docker compose up --build -d
   ```

   Al iniciar, la API aplica sola las migraciones pendientes de Prisma (`prisma migrate deploy`).

4. Verifica que todo esté funcionando:
   - **Frontend (SPA servida por Nginx):** http://localhost:8080
   - **API a través del proxy de Nginx:** http://localhost:8080/api/health
     (responde `"baseDatos": "conectada"` cuando la API llega a PostgreSQL)
   - **PostgreSQL:** `localhost:5432`, con el usuario, la contraseña y la base que definiste en `.env`
     (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` y `DB_PORT`)

   > Si deseas exponer Nginx en otro puerto (por ejemplo el `80`), define la variable `APP_PORT`:
   > ```bash
   > APP_PORT=80 docker compose up --build -d
   > ```

5. Comandos útiles de Docker Compose:
   ```bash
   # Ver estado de los servicios
   docker compose ps

   # Ver logs en tiempo real
   docker compose logs -f

   # Detener y eliminar contenedores
   docker compose down
   ```

---

## Instalación y ejecución local (desarrollo)

### 1. Base de datos

Levanta solo PostgreSQL con Docker:
```bash
docker compose up -d db
```

### 2. Backend (`apps/api`)

```bash
cd apps/api
cp .env.example .env    # en PowerShell: copy .env.example .env
npm install             # también genera el cliente de Prisma
npm run db:deploy       # aplica las migraciones a la base de datos
npm run dev
```

La API quedará disponible en `http://localhost:3000` (endpoint de salud: `http://localhost:3000/api/health`).

Scripts disponibles en `apps/api`:
```bash
npm test                # Ejecuta las pruebas con Vitest
npm run test:coverage   # Ejecuta pruebas y reporte de cobertura (mínimo 70%)
npm run build           # Genera el cliente de Prisma y compila TypeScript en dist/
npm start               # Ejecuta el build compilado
npm run db:migrate      # Crea una migración nueva tras cambiar prisma/schema.prisma
npm run db:deploy       # Aplica las migraciones pendientes
npm run db:studio       # Abre Prisma Studio para ver los datos
```

### 3. Frontend (`apps/web`)

En otra terminal:
```bash
cd apps/web
npm install
npm run dev
```

Scripts disponibles en `apps/web`:
```bash
npm run dev       # Servidor de desarrollo con Vite
npm run lint      # Análisis estático con ESLint
npm run build     # Verificación de tipos y build de producción en dist/
npm run preview   # Vista previa local del build de producción
```

---

## Cómo funciona Nginx en Docker Compose

El archivo `apps/web/nginx.conf` configura Nginx con dos reglas principales:
- **`/api/`**: redirige las peticiones al servicio interno `http://api:3000` dentro de la red de Docker (`senacasa-net`), conservando la ruta `/api/...`.
- **`/`**: sirve los archivos estáticos de la SPA generados por Vite y aplica `try_files $uri $uri/ /index.html;` para que las rutas internas de React funcionen al recargar la página.

---

## Flujo de trabajo (Git Flow)

- `main` y `develop` son ramas protegidas (requieren Pull Request con al menos 1 revisión aprobada).
- Toda nueva funcionalidad o corrección se crea desde `develop` (por ejemplo `feat/scrum-XX-descripcion`) y se integra mediante Pull Request hacia `develop`.
