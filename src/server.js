const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { client } = require('./lib/redis');
const { createUserSchema, authSchema } = require('./lib/validation');
const argon2 = require('argon2');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./openapi.json');

function createApp() {
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));

  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    message: { error: 'Too many requests, slow down' }
  });

    const { verifyJwt } = require('./middleware/auth');

    // public health check
    app.get('/health', (req, res) => res.json({ status: 'ok' }));

    // Verify token endpoint - protected, returns token claims
    app.get('/verify-token', verifyJwt, (req, res) => {
      const payload = req.user || {};
      return res.status(200).json({ valid: true, payload });
    });

  // OpenAPI & docs
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
  app.get('/openapi.json', (req, res) => res.json(openapi));
  // wire routes
  const authRoutes = require('./routes/auth');
  const healthRoutes = require('./routes/health');

  app.use('/', authRoutes);
  app.use('/', healthRoutes);

  const createUserHandler = async (req, res) => {
    try {
      const { error, value } = createUserSchema.validate(req.body);
      if (error) return res.status(400).json({ error: error.message });

      const { username, password } = value;
      const key = `user:${username}`;

      // check for existing user using EXISTS
      const exists = await client.exists(key);
      if (exists) return res.status(400).json({ error: 'username already exists' });

      const hash = await argon2.hash(password);
      const payload = { passwordHash: hash, createdAt: new Date().toISOString() };

      // Use SET with NX to avoid race conditions
      const setResult = await client.set(key, JSON.stringify(payload), { NX: true });
      if (!setResult) return res.status(400).json({ error: 'username already exists' });

      return res.status(200).json({ username, createdAt: payload.createdAt });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: 'internal_server_error' });
    }
  };

  app.post('/register', authLimiter, createUserHandler);

  const jwt = require('jsonwebtoken');
  const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-not-for-prod';
  const ACCESS_TOKEN_EXPIRES_SECONDS = parseInt(process.env.ACCESS_TOKEN_EXPIRES_SECONDS || '900', 10);

  const authHandler = async (req, res) => {
    try {
      const { error, value } = authSchema.validate(req.body);
      if (error) return res.status(400).json({ error: error.message });

      const { username, password } = value;
      const key = `user:${username}`;
      const raw = await client.get(key);
      if (!raw) return res.status(401).json({ error: 'invalid_credentials' });

      const user = JSON.parse(raw);
      const match = await argon2.verify(user.passwordHash, password);
      if (!match) return res.status(401).json({ error: 'invalid_credentials' });

      const token = jwt.sign({ sub: username }, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES_SECONDS });
      return res.status(200).json({ accessToken: token, expiresIn: ACCESS_TOKEN_EXPIRES_SECONDS });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: 'internal_server_error' });
    }
  };

  app.post('/login', authLimiter, authHandler);

  // generic 404 handler
  app.use((req, res) => res.status(404).json({ error: 'not_found' }));

  return app;
}

module.exports = { createApp };
