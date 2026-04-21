# Use official Node.js image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package files first for caching
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Copy SQL migration files to dist so they are near the compiled migration script
RUN mkdir -p dist/db/migrations && cp src/db/migrations/*.sql dist/db/migrations/

# Expose port
EXPOSE 3000

# Start command (Run migrations before starting)
CMD ["sh", "-c", "node dist/db/migrations/migrate.js && node dist/api/server.js"]
