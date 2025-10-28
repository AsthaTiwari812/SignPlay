/**
 * Production Environment Configuration
 * Handles production-specific settings, logging, monitoring, and health checks
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env.production') });

/**
 * Production Configuration Object
 */
export const productionConfig = {
  // Application Settings
  app: {
    name: process.env.NEXT_PUBLIC_APP_NAME || 'SignPlay',
    version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
    environment: 'production',
    port: parseInt(process.env.PORT) || 5000,
    frontendPort: parseInt(process.env.FRONTEND_PORT) || 3000,
  },

  // Database Configuration
  database: {
    uri: process.env.MONGODB_URI,
    options: {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      bufferMaxEntries: 0,
      retryWrites: true,
      w: 'majority',
    },
  },

  // Security Configuration
  security: {
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    bcryptSaltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS) || 12,
    corsOrigin: process.env.CORS_ORIGIN,
    corsCredentials: process.env.CORS_CREDENTIALS === 'true',
    rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
    rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'combined',
    enableConsole: true,
    enableFile: true,
    logDirectory: path.join(__dirname, '../logs'),
    maxFiles: '14d',
    maxSize: '20m',
  },

  // Health Check Configuration
  healthCheck: {
    interval: parseInt(process.env.HEALTH_CHECK_INTERVAL) || 60000,
    timeout: parseInt(process.env.HEALTH_CHECK_TIMEOUT) || 10000,
    endpoints: [
      '/api/health',
      '/api/health/database',
      '/api/health/memory',
      '/api/health/disk',
    ],
  },

  // Monitoring Configuration
  monitoring: {
    enabled: process.env.ENABLE_MONITORING === 'true',
    analyticsApiKey: process.env.ANALYTICS_API_KEY,
    errorReporting: {
      enabled: true,
      maxErrors: 100,
      reportingInterval: 300000, // 5 minutes
    },
    performance: {
      enabled: true,
      sampleRate: 0.1, // 10% sampling
      maxMetrics: 1000,
    },
  },

  // SSL/TLS Configuration
  ssl: {
    enabled: process.env.SSL_CERT_PATH && process.env.SSL_KEY_PATH,
    certPath: process.env.SSL_CERT_PATH,
    keyPath: process.env.SSL_KEY_PATH,
  },

  // File Upload Configuration
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760,
    uploadPath: process.env.UPLOAD_PATH || './uploads',
    allowedTypes: (process.env.ALLOWED_FILE_TYPES || 'image/jpeg,image/png,application/json').split(','),
  },
};

/**
 * Validate Production Configuration
 */
export function validateProductionConfig() {
  const errors = [];

  // Required environment variables
  const required = [
    'MONGODB_URI',
    'JWT_SECRET',
    'CORS_ORIGIN',
    'NEXT_PUBLIC_API_URL',
    'NEXT_PUBLIC_FRONTEND_URL',
  ];

  required.forEach(key => {
    if (!process.env[key]) {
      errors.push(`Missing required environment variable: ${key}`);
    }
  });

  // JWT Secret validation
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters long for production');
  }

  // MongoDB URI validation
  if (process.env.MONGODB_URI && !process.env.MONGODB_URI.startsWith('mongodb')) {
    errors.push('MONGODB_URI must be a valid MongoDB connection string');
  }

  // CORS Origin validation
  if (process.env.CORS_ORIGIN && !process.env.CORS_ORIGIN.startsWith('https://')) {
    console.warn('Warning: CORS_ORIGIN should use HTTPS in production');
  }

  if (errors.length > 0) {
    throw new Error(`Production configuration validation failed:\n${errors.join('\n')}`);
  }

  return true;
}

/**
 * Initialize Production Environment
 */
export function initializeProduction() {
  try {
    // Validate configuration
    validateProductionConfig();

    // Set Node.js production optimizations
    process.env.NODE_ENV = 'production';
    
    // Disable unnecessary features for production
    process.env.NODE_OPTIONS = '--max-old-space-size=2048';

    console.log('✅ Production environment initialized successfully');
    console.log(`📱 Application: ${productionConfig.app.name} v${productionConfig.app.version}`);
    console.log(`🌐 Environment: ${productionConfig.app.environment}`);
    console.log(`🔒 Security: Rate limiting and CORS enabled`);
    console.log(`📊 Monitoring: ${productionConfig.monitoring.enabled ? 'Enabled' : 'Disabled'}`);

    return productionConfig;
  } catch (error) {
    console.error('❌ Failed to initialize production environment:', error.message);
    process.exit(1);
  }
}

export default productionConfig;