FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY public ./public

# src/db.js 会在运行时自动创建 data 目录
EXPOSE 3000

CMD ["npm", "start"]
