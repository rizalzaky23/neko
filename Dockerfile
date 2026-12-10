FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production PORT=3000

# Tanpa dependency: cukup salin server, pengetahuan Neko, dan halaman.
# .env tidak ikut ke image; isinya diberikan lewat env_file di compose.yaml.
COPY package.json server.js ./
COPY knowledge ./knowledge
COPY public ./public

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server.js"]
