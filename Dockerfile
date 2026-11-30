FROM node:22-alpine
WORKDIR /app
COPY package.json server.js ./
COPY public ./public
ENV PORT=6620 DATA_DIR=/data NODE_ENV=production
VOLUME /data
EXPOSE 6620
HEALTHCHECK --interval=60s --timeout=5s CMD wget -qO- http://127.0.0.1:6620/api/session || exit 1
CMD ["node", "server.js"]
