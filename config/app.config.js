/**
 * Unified Application Configuration
 * This file contains configuration for both frontend and backend
 */

const isDevelopment = process.env.NODE_ENV === 'development'
const isProduction = process.env.NODE_ENV === 'production'
const isTest = process.env.NODE_ENV === 'test'

const config = {
  // Environment
  environment: process.env.NODE_ENV || 'development',
  isDevelopment,
  isProduction,
  isTest,

  // Application Info
  app: {
    name: process.env.NEXT_PUBLIC_APP_NAME || 'SignPlay',
    version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
  },

  // Frontend Configuration
  frontend: {
    port: parseInt(process.env.FRONTEND_PORT) || 3000,
    url: process.env.NEXT_PUBLIC_FRONTEND_URL || 'http://localhost:3000',
    apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
  },

  // Backend Configuration
  backend: {
    port: parseInt(process.env.BACKEND_PORT) || parseInt(process.env.PORT) || 5000,
    host: process.env.BACKEND_HOST || 'localhost',
    mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/signplay',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    corsCredentials: process.env.CORS_CREDENTIALS === 'true',
  },

  // Database Configuration
  database: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/signplay',
    host: process.env.MONGODB_HOST || 'localhost',
    port: parseInt(process.env.MONGODB_PORT) || 27017,
    name: process.env.MONGODB_DATABASE || 'signplay',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      bufferCommands: false,
      bufferMaxEntries: 0,
    },
  },

  // Authentication Configuration
  auth: {
    jwtSecret: process.env.JWT_SECRET || 'fallback-secret-key-change-in-production',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    bcryptSaltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12,
  },

  // File Upload Configuration
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760, // 10MB
    uploadPath: process.env.UPLOAD_PATH || './uploads',
    allowedTypes: process.env.ALLOWED_FILE_TYPES?.split(',') || ['image/jpeg', 'image/png', 'application/json'],
  },

  // Rate Limiting Configuration
  rateLimit: {
    enabled: process.env.ENABLE_RATE_LIMITING === 'true',
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // 15 minutes
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  },

  // Security Configuration
  security: {
    corsOptions: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      credentials: process.env.CORS_CREDENTIALS === 'true',
      optionsSuccessStatus: 200,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    },
  },

  // Logging Configuration
  logging: {
    enabled: process.env.ENABLE_LOGGING !== 'false',
    level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
    format: process.env.LOG_FORMAT || (isDevelopment ? 'dev' : 'combined'),
  },

  // Health Check Configuration
  healthCheck: {
    interval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || (isDevelopment ? 30000 : 60000),
    timeout: parseInt(process.env.HEALTH_CHECK_TIMEOUT) || (isDevelopment ? 5000 : 10000),
  },

  // Development Tools
  development: {
    enableCors: process.env.ENABLE_CORS !== 'false',
    enableLogging: process.env.ENABLE_LOGGING !== 'false',
    enableRateLimit: process.env.ENABLE_RATE_LIMITING === 'true',
  },

  // Production Settings
  production: {
    enableMonitoring: process.env.ENABLE_MONITORING === 'true',
    analyticsApiKey: process.env.ANALYTICS_API_KEY,
    sslCertPath: process.env.SSL_CERT_PATH,
    sslKeyPath: process.env.SSL_KEY_PATH,
  },
}

// Validation warnings for production
if (isProduction) {
  if (config.auth.jwtSecret.includes('fallback') || config.auth.jwtSecret.length < 32) {
    console.warn('⚠️  WARNING: JWT_SECRET appears to be insecure for production use')
  }
  
  if (config.backend.corsOrigin.includes('localhost')) {
    console.warn('⚠️  WARNING: CORS_ORIGIN appears to be set to localhost in production')
  }
}

module.exports = config