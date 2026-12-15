import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().port().default(3001),
  APP_TIMEZONE: Joi.string().default('UTC'),

  // Database
  MYSQL_HOST: Joi.string().hostname().default('localhost'),
  MYSQL_PORT: Joi.number().port().default(3306),
  MYSQL_ROOT_PASSWORD: Joi.string().required(),
  MYSQL_DATABASE: Joi.string().required(),
  MYSQL_USER: Joi.string().required(),
  MYSQL_PASSWORD: Joi.string().required(),
  DATABASE_URL: Joi.string().uri().required(),

  // Redis
  REDIS_HOST: Joi.string().hostname().default('localhost'),
  REDIS_PORT: Joi.number().port().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').optional(),
  REDIS_DB: Joi.number().integer().min(0).max(15).default(0),

  // Mail
  MAIL_HOST: Joi.string().hostname().default('localhost'),
  MAIL_PORT: Joi.number().port().default(1025),
  MAIL_USER: Joi.string().allow('').optional(),
  MAIL_PASSWORD: Joi.string().allow('').optional(),
  MAIL_FROM: Joi.string().email().default('noreply@example.com'),
  MAIL_FROM_NAME: Joi.string().default('Gymm'),

  // JWT
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  // Security
  BCRYPT_ROUNDS: Joi.number().integer().min(10).max(15).default(12),
  RATE_LIMIT_WINDOW_MS: Joi.number().integer().default(60000),
  RATE_LIMIT_MAX_REQUESTS: Joi.number().integer().default(60),
  RATE_LIMIT_LOGIN_MAX: Joi.number().integer().default(10),

  // CORS
  CORS_ORIGIN: Joi.string().uri().default('http://localhost:3000'),

  // Feature Flags
  ENABLE_SWAGGER: Joi.boolean().default(true),
  ENABLE_DEMO_LOGIN: Joi.boolean().default(false),
});
