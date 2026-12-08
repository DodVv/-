FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY tsconfig.json ./
COPY lib ./lib
COPY src ./src
COPY db ./db

ENV HOST=0.0.0.0
ENV PORT=8788
EXPOSE 8788

CMD ["npx", "tsx", "src/server.ts"]
