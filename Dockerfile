# Multi-stage Dockerfile for React/Vite development and production

# --- Development / Build Stage ---
FROM node:20-alpine AS builder
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm ci

# Copy the rest of the application files
COPY . .

# Build the application for production
RUN npm run build

# --- Production Stage ---
FROM nginx:stable-alpine AS production
# Copy build output to Nginx HTML folder
COPY --from=builder /app/dist /usr/share/nginx/html

# Expose port 80 for Nginx
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
