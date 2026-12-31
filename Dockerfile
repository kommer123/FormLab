FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node package.json index.js server32.js ./
COPY --chown=node:node src/ src/
USER node
ENV HOST=0.0.0.0 PORT=3000
EXPOSE 3000
CMD ["node","server32.js"]
