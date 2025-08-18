FROM node:20-bookworm-slim

WORKDIR /app

# bessere Layer-Caches für deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Rest der App
COPY . .

EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
