const express = require('express');
const { client } = require('../lib/redis');
const { createUserSchema, authSchema } = require('../lib/validation');
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const config = require('../lib/config');
const { verifyJwt } = require('../middleware/auth');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { error, value } = createUserSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.message });

    const { username, password } = value;
    const key = `user:${username}`;
    const exists = await client.exists(key);
    if (exists) return res.status(400).json({ error: 'username already exists' });

    const hash = await argon2.hash(password);
    const payload = { passwordHash: hash, createdAt: new Date().toISOString() };
    const setResult = await client.set(key, JSON.stringify(payload), { NX: true });
    if (!setResult) return res.status(400).json({ error: 'username already exists' });

    return res.status(200).json({ username, createdAt: payload.createdAt });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/login', async (req, res) => {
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

    const token = jwt.sign({ sub: username }, config.jwtSecret, { expiresIn: config.accessTokenExpires });
    return res.status(200).json({ accessToken: token, expiresIn: config.accessTokenExpires });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.get('/verify-token', verifyJwt, (req, res) => res.status(200).json({ valid: true, payload: req.user || {} }));

module.exports = router;
