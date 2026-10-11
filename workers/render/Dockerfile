FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 fonts-dejavu-core ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/creative
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY workers/render ./workers/render
COPY lib/creative/contracts.ts ./lib/creative/contracts.ts
RUN node workers/render/build.mjs && node --input-type=module -e "import {ensureBrowser} from '@remotion/renderer'; await ensureBrowser();"
RUN chown -R node:node /opt/creative
USER node
ENTRYPOINT ["node", "workers/render/run.mjs"]
