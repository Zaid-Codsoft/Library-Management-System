import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  finePerDay: Number(process.env.FINE_PER_DAY) || 0.5,
  defaultLoanDays: Number(process.env.DEFAULT_LOAN_DAYS) || 14,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};

if (!config.databaseUrl) {
  console.warn('WARNING: DATABASE_URL is not set. Copy backend/.env.example to backend/.env');
}
