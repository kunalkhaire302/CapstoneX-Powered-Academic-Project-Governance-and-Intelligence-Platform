FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN chown -R node:node /app
USER node
EXPOSE 5000
CMD ["sh", "-c", "npm run db:bootstrap && node src/app.js"]
