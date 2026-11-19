FROM node:24.11.1-alpine3.22 AS compilacion
WORKDIR /compilacion
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.28.0-alpine
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=compilacion /compilacion/dist /usr/share/nginx/html
USER 101:101
EXPOSE 8080
# No se ejecutan scripts de plantillas ni se incorporan variables secretas al frontend.
ENTRYPOINT ["nginx", "-g", "daemon off;"]
