require('dotenv').config();

const toInt = (v, d) => (v ? parseInt(v, 10) : d);

const config = {
  env: process.env.NODE_ENV || 'development',
  port: toInt(process.env.PORT, 3000),
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-not-for-prod',
  baseUrl: process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
  accessTokenExpires: toInt(process.env.ACCESS_TOKEN_EXPIRES_SECONDS, 900),
  refreshTokenExpires: toInt(process.env.REFRESH_TOKEN_EXPIRES_SECONDS, 604800)
};

module.exports = config;
