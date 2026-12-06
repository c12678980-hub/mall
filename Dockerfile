# ---- build stage: compiles the React client into dist/ ----
FROM node:26-alpine AS build
RUN apk upgrade --no-cache
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# ---- runtime stage: only the Express server and the built client ----
# The browser libraries (firebase, react, lucide-react, framer-motion) are bundled
# into dist/ by Vite; the server imports nothing but express. Installing just the
# server dependency keeps the final image small (~60 MB), which also lets the image
# security scan finish inside its disk budget.
FROM node:26-alpine
# The date keys the build cache so this layer installs today's OS fixes; AppJet keeps it current on deploy.
RUN echo "os-refresh 2026-12-06" && apk upgrade --no-cache
WORKDIR /app
COPY package.json ./
RUN npm pkg delete dependencies devDependencies overrides \
 && npm install --omit=dev --no-audit --no-fund --no-save express@4.22.3 \
 && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
# IMPORTANT: your server MUST listen on 0.0.0.0 and process.env.PORT.
RUN mkdir -p /app /home/appjet && chown -R 10001:10001 /app /home/appjet
ENV HOME=/home/appjet
USER 10001:10001
CMD ["npm", "start"]
