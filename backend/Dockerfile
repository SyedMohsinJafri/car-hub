FROM node:22-alpine

WORKDIR /app
COPY backend/package.json ./package.json
RUN npm install --omit=dev
COPY backend/src ./src

ENV NODE_ENV=production
EXPOSE 4000
CMD ["npm", "start"]
