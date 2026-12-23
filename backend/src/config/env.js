const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || (
  nodeEnv === 'production'
    ? ''
    : 'medicare_dev_secret_change_in_production_2026'
);

if (nodeEnv === 'production' && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error('FATAL: JWT_SECRET must be set to at least 32 characters in production.');
}

module.exports = {
  port: Number(process.env.PORT || 5000),
  nodeEnv,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbClient: (process.env.DB_CLIENT || 'sqlite').toLowerCase(),
  sqlitePath: path.resolve(__dirname, '../../', process.env.SQLITE_PATH || 'data/medicare.sqlite'),
  mysql: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'medicare_db',
  },
};
