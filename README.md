# Authentication API (Node.js + Redis + JWT)
This project is a lightweight authentication service for internal use.
It allows internal services to:

- Register users

- Authenticate using username/password

- Issue and verify JWT access tokens

- Perform basic health checks

The service is designed to be fast, stateless, and easy to operate, with Redis used as the backing store.

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Run Redis (local or Docker):

```bash
# with Docker
docker run -d --name redis-local -p 6379:6379 redis:7-alpine
```

3. Start the app (set `JWT_SECRET` in production):

```bash
cp .env.example .env   # optional for local dev
npm start
```

4. Run tests:

```bash
npm test
```

## API Endpoints



| Method | Endpoint        | Description                               |
| ------ | --------------- | ----------------------------------------- |
| POST   | `/register`     | Register a new user                       |
| POST   | `/login`        | Authenticate and receive a JWT            |
| GET    | `/verify-token` | Verify and inspect JWT claims (protected) |
| GET    | `/health`       | Public health check                       |


## Tokens & usage

- JWTs are signed with `JWT_SECRET` (set in environment). By default a dev secret is used — do NOT use that in production.
- Access tokens expire after `ACCESS_TOKEN_EXPIRES_SECONDS` (default 900s). Set via env var.

Example login and verify flow:

```bash
# register
curl -s -X POST http://localhost:3000/register -H 'Content-Type: application/json' -d '{"username":"alice","password":"Str0ng!Pass"}'

# login -> get accessToken
curl -s -X POST http://localhost:3000/login -H 'Content-Type: application/json' -d '{"username":"alice","password":"Str0ng!Pass"}'

# verify token
curl -H "Authorization: Bearer <accessToken>" http://localhost:3000/verify-token
```

## Docker Compose (local/CI)

Bring up Redis and the app together:

```bash
docker compose up --build
```

The `docker-compose.yml` starts Redis and the Node app with `REDIS_URL` pointed at the Redis container.

For local development you can copy `.env.example` to `.env` and fill secrets:

```bash
cp .env.example .env
# edit .env and set JWT_SECRET
```

## OpenAPI

The API spec is available at `GET /openapi.json` and interactive docs at `GET /docs` when the app is running.

## Security notes & TODO

- Password complexity is enforced (min 8 chars, upper, lower, digit, special).
- Requests are limited per minute on auth endpoints via rate limiting.
- `helmet` is used for basic header hardening.

Areas for production hardening (future work):
- Use TLS (HTTPS) — the server currently listens over HTTP; use a reverse proxy or enable TLS for production.
- Account lockouts and exponential backoff to reduce brute-force beyond basic rate limiting.
- Add refreshable authentication tokens (JWT or opaque tokens) with proper signing and rotation, if services require tokens.
- Add audit logging and monitoring for auth events.
- Rotate Argon2 parameters based on environment and apply peppering if required.
- Secure Redis (ACLs, require auth, use TLS) in production.

