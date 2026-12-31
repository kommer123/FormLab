FROM node:24-alpine
WORKDIR /app
RUN mkdir -p /app/data && chown node:node /app /app/data
COPY --chown=node:node package.json index.js server32.js ./
COPY --chown=node:node src/ src/
COPY --chown=node:node cloud/link-lab.mjs cloud/link-lab.mjs
USER node
RUN npm run build
ENV PORT=3000 FORMLAB_DB=/app/data/formlab.sqlite
EXPOSE 3000
CMD ["node","src/v5/server.js","--container"]
