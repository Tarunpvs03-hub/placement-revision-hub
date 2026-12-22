import 'dotenv/config';

const jwtSecret = process.env.JWT_SECRET || 'dev_jwt_secret_change_me_at_least_32_characters';

const rawClientUrls = process.env.CLIENT_URL || 'http://localhost:5173';
const clientOrigins = rawClientUrls
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: clientOrigins[0] || 'http://localhost:5173',
  clientOrigins,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || '',
  isProd: process.env.NODE_ENV === 'production',
};
