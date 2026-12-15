FROM node:22.23.5-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

ENV NODE_ENV=production
WORKDIR /opt/openserp-mcp

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts \
    && npm cache clean --force

USER node

ENTRYPOINT ["node", "node_modules/@openserp/mcp/dist/index.js"]
CMD ["--http", "--host", "0.0.0.0", "--port", "3333"]
