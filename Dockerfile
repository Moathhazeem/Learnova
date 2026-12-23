# Stage 1: Build React/Vite frontend
FROM node:22-alpine AS frontend-build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# Stage 2: Production runtime (Node 22 serving Express API + built dist/)
FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

# Install backend production dependencies
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

# Copy backend source and built frontend
COPY server ./server
COPY --from=frontend-build /app/dist ./dist

# Ensure uploads directory exists
RUN mkdir -p /app/server/uploads

WORKDIR /app/server

EXPOSE 5000

CMD ["node", "index.js"]
