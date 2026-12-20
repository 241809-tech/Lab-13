# Orbit Supply · Lab 13

[![Orbit Supply CI/CD](https://github.com/241809-tech/Lab-13/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/241809-tech/Lab-13/actions/workflows/ci-cd.yml)

**Muhammad Hassan Abbas · 241809**  
Full Stack Web Development

This lab packages the [Lab 12 Axios storefront](https://github.com/241809-tech/Lab-12) and its Node.js API in a Docker image. A named volume keeps the SQLite database when the container is replaced.

## Run with Docker

Start Docker Desktop or Docker Engine with Compose v2, then run these commands in the repository root.

```sh
docker compose up --build -d --wait
docker compose ps
```

Open [Orbit Supply](http://127.0.0.1:3000) and [the health check](http://127.0.0.1:3000/api/health). Sign up with fictional information and place a practice order. Recreate the container to verify that your account still works.

```sh
docker compose up -d --force-recreate --wait
docker compose logs --tail 30 store
docker compose down
```

The last command stops the service and keeps the database. The container runs as the unprivileged Node user with a read-only application filesystem. Only the database volume is writable. The host port binds to loopback. Set `STORE_PORT` if port 3000 is occupied.

## CI/CD

[View workflow runs](https://github.com/241809-tech/Lab-13/actions) · [Pipeline source](.github/workflows/ci-cd.yml)

| Stage | Trigger | Result |
| --- | --- | --- |
| Test | Pull request, push to main or manual run | Check syntax, Compose configuration, Axios integration and SQLite operations |
| Image | Tests pass | Build the Docker image, complete a checkout and verify the same order after replacing the container |
| Publish | Successful main build | Save the tested image with its commit tag, generate a SHA-256 checksum and publish the archive as an Actions artifact |
| Staging | Image published | Verify and load the archive on a clean runner, deploy with Compose, test the running store and remove the temporary environment |
| Production | Staging passes and deployment is enabled | Update the persistent Docker host and restore the previous image if health checks fail |

### Run the published Docker image

Open a successful [main workflow run](https://github.com/241809-tech/Lab-13/actions/workflows/ci-cd.yml). Download the **orbit-supply** artifact and unzip it into the repository root. The image archive and checksum are retained for 30 days. A manual main run produces a fresh download. In Bash, run the following commands from the matching commit.

```sh
sha256sum -c SHA256SUMS
docker image load -i orbit-supply.tar.gz
export STORE_IMAGE="orbit-supply:$(git rev-parse HEAD)"
docker compose up -d --no-build --pull never --wait
```

The commit tag identifies the build. The staging and production jobs both verify the archive before loading the image. Neither job rebuilds the application.

## Persistent deployment configuration

Staging lasts for the GitHub Actions job. To keep a deployment running, use a Linux SSH host with Docker, Compose v2, Bash and curl. Configure a protected GitHub environment named `production` with these secrets.

| Secret | Value |
| --- | --- |
| DEPLOY_TARGET | SSH destination in user@host form |
| DEPLOY_SSH_KEY | Dedicated Ed25519 deployment key |
| DEPLOY_KNOWN_HOSTS | Verified host key entry |

Set the repository variable `DEPLOY_PRODUCTION` to `true` and run the workflow from main. The deployment script uses the existing named volume. The host serves the store on loopback port 3000. Use an HTTPS reverse proxy if you need external access. Only use sample data in this classroom application.

## Application and tests

Use Node.js 24 or newer. The browser dependencies are included, so no package installation or CDN is required.

```sh
npm start
```

Open [the store](http://127.0.0.1:3000). Sign up with sample details, add a product, change the quantity and complete the practice checkout. Open the Network tab and filter by `/api/` to follow the requests. No payment is collected.

## How the storefront connects

Every page loads the local Axios bundle, then [api.js](api.js), then [app.js](app.js). The shared client uses the relative base URL `/api/`, sends session cookies, sets a ten-second timeout and shows server validation errors. A protected request without a session redirects to login.

| Store action | API calls |
| --- | --- |
| Load the catalog | GET /api/products |
| Create an account or sign in | POST /api/auth/signup or /api/auth/login |
| Check or end a session | GET /api/auth/me and POST /api/auth/logout |
| Read the cart or add a product | GET /api/cart and POST /api/cart/items |
| Change quantity or remove a product | PATCH or DELETE /api/cart/items/:id |
| Place an order and load a receipt | POST /api/orders and GET /api/orders/:id |

[server.js](server.js) calculates totals and commits each order and cart update in one SQLite transaction. The database defaults to `data/store.sqlite`. Set `DB_PATH` to change it. See the [schema](database/schema.sql) and [relationships](database/ER_DIAGRAM.md).

## Verification

Run `npm test` to exercise the actual Axios browser bundle against a temporary HTTP server and verify validation, authentication, product changes, order history and persistence across restarts. The tests use isolated databases. Check [API health](http://127.0.0.1:3000/api/health) while the server is running.

This is a classroom store. Use fictional information. Local development enables catalog editing for the CRUD tests. Production mode disables catalog changes by default.

## Bundled libraries

- [Axios 1.22.0](https://github.com/axios/axios/tree/v1.22.0) was bundled from the upstream browser entry with webpack. The [MIT license](assets/axios/LICENSE) is included.
- Bootstrap 5.3.8 is included with its license notice in the stylesheet.
