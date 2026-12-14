# Etapa 1: compilación de la SPA (React + Vite)
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build

# Etapa 2: Nginx sin privilegios de root sirviendo la SPA y redirigiendo /api al backend
FROM nginxinc/nginx-unprivileged:1.27-alpine AS production

COPY --chown=nginx:nginx nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=nginx:nginx /app/dist /usr/share/nginx/html

USER nginx

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
