# The build output is the same for every platform, so build on the fastest one.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
ENV NG_CLI_ANALYTICS=false
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The key ends up in the website, but not in the history of the image.
RUN --mount=type=secret,id=primeui_license_key,env=PRIMEUI_LICENSE_KEY npm run build

# Runs as a normal user, on port 8080.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/cookbook-frontend/browser /usr/share/nginx/html
