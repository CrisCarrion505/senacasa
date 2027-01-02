# Etapa 1: compilación de TypeScript
FROM node:22-alpine AS builder

# Prisma necesita OpenSSL para su motor de migraciones
RUN apk add --no-cache openssl

WORKDIR /app

# --ignore-scripts evita ejecutar scripts de instalación de terceros; npm run build ejecuta prisma generate
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --ignore-scripts

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Etapa 2: imagen de producción
FROM node:22-alpine AS production

RUN apk add --no-cache openssl

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# prisma (CLI) es dependencia de producción: se usa para aplicar las migraciones al iniciar
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --omit=dev --ignore-scripts

COPY --from=builder /app/dist ./dist
# Aquí se monta el volumen de los videos; hereda el dueño de esta carpeta
RUN mkdir -p /app/videos && chown -R node:node /app

USER node

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

# Aplica las migraciones pendientes y luego inicia la API
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
