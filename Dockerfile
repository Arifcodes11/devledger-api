# DevLedger API — Render (free tier) friendly image
FROM node:22

WORKDIR /app
ENV NODE_ENV=production

# Install dependencies first (better layer caching).
# prisma + typescript are runtime dependencies so the build works
# even when devDependencies are skipped in production installs.
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund

# Copy source and build
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
COPY scripts ./scripts
RUN npx prisma generate && npm run build

# Render injects $PORT at runtime; 3000 is the local default.
EXPOSE 3000

# Apply pending migrations against Neon, then start the API.
CMD ["npm", "run", "start:prod"]
