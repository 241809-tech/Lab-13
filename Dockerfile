FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DB_PATH=/app/data/store.sqlite
RUN mkdir -p /app/data && chown node:node /app/data
COPY server.js api.js app.js theme.css *.html ./
COPY assets/ ./assets/
COPY images/ ./images/
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=4s --start-period=5s --retries=5 \
  CMD ["node","-e","fetch('http://127.0.0.1:3000/api/health').then(async r=>{if(!r.ok||(await r.json()).status!=='ok')process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
