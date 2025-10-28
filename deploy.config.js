/**
 * Deployment Configuration for SignPlay
 * This file contains deployment settings for different environments
 */

const deployConfig = {
  development: {
    frontend: {
      port: parseInt(process.env.FRONTEND_PORT) || 3000,
      host: 'localhost',
      protocol: 'http',
      url: process.env.NEXT_PUBLIC_FRONTEND_URL || 'http://localhost:3000',
    },
    backend: {
      port: parseInt(process.env.BACKEND_PORT) || 5000,
      host: 'localhost',
      protocol: 'http',
      url: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
    },
    database: {
      host: process.env.MONGODB_HOST || 'localhost',
      port: parseInt(process.env.MONGODB_PORT) || 27017,
      name: process.env.MONGODB_DATABASE || 'signplay',
      uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/signplay',
    },
    ssl: false,
    compression: false,
    cors: {
      enabled: true,
      origin: 'http://localhost:3000',
    },
    rateLimit: {
      enabled: false,
    },
  },

  staging: {
    frontend: {
      port: parseInt(process.env.FRONTEND_PORT) || 3000,
      host: '0.0.0.0',
      protocol: 'https',
      url: process.env.STAGING_FRONTEND_URL || 'https://staging.signplay.com',
    },
    backend: {
      port: parseInt(process.env.BACKEND_PORT) || 5000,
      host: '0.0.0.0',
      protocol: 'https',
      url: process.env.STAGING_BACKEND_URL || 'https://api-staging.signplay.com',
    },
    database: {
      host: process.env.MONGODB_HOST || 'mongodb-staging',
      port: parseInt(process.env.MONGODB_PORT) || 27017,
      name: process.env.MONGODB_DATABASE || 'signplay_staging',
      uri: process.env.MONGODB_URI,
    },
    ssl: true,
    compression: true,
    cors: {
      enabled: true,
      origin: process.env.STAGING_FRONTEND_URL || 'https://staging.signplay.com',
    },
    rateLimit: {
      enabled: true,
    },
    monitoring: {
      enabled: true,
      healthCheck: '/api/health',
      metricsEndpoint: '/api/metrics',
    },
  },

  production: {
    frontend: {
      port: parseInt(process.env.FRONTEND_PORT) || 3000,
      host: '0.0.0.0',
      protocol: 'https',
      url: process.env.PRODUCTION_FRONTEND_URL || 'https://signplay.com',
    },
    backend: {
      port: parseInt(process.env.BACKEND_PORT) || 5000,
      host: '0.0.0.0',
      protocol: 'https',
      url: process.env.PRODUCTION_BACKEND_URL || 'https://api.signplay.com',
    },
    database: {
      host: process.env.MONGODB_HOST || 'mongodb-prod',
      port: parseInt(process.env.MONGODB_PORT) || 27017,
      name: process.env.MONGODB_DATABASE || 'signplay_production',
      uri: process.env.MONGODB_URI,
    },
    ssl: true,
    compression: true,
    cors: {
      enabled: true,
      origin: process.env.PRODUCTION_FRONTEND_URL || 'https://signplay.com',
    },
    rateLimit: {
      enabled: true,
    },
    monitoring: {
      enabled: true,
      healthCheck: '/api/health',
      metricsEndpoint: '/api/metrics',
      analytics: {
        enabled: process.env.ENABLE_MONITORING === 'true',
        apiKey: process.env.ANALYTICS_API_KEY,
      },
    },
    security: {
      ssl: {
        certPath: process.env.SSL_CERT_PATH,
        keyPath: process.env.SSL_KEY_PATH,
      },
    },
  },
}

// Build configuration based on environment
const buildConfig = (env = 'development') => {
  const config = deployConfig[env] || deployConfig.development

  return {
    ...config,
    environment: env,
    isProduction: env === 'production',
    isDevelopment: env === 'development',
    isStaging: env === 'staging',
    
    // Build-specific settings
    build: {
      outputDir: '.next',
      staticDir: 'public',
      assetsDir: 'assets',
      standalone: env === 'production',
    },
    
    // Docker settings
    docker: {
      registry: process.env.DOCKER_REGISTRY || 'docker.io',
      namespace: process.env.DOCKER_NAMESPACE || 'signplay',
      tag: process.env.DOCKER_TAG || (env === 'production' ? 'latest' : env),
    },
    
    // Health check settings
    healthCheck: {
      endpoints: ['/api/health', '/'],
      timeout: env === 'production' ? 10000 : 5000,
      retries: 3,
      interval: env === 'production' ? 60000 : 30000,
    },
  }
}

// Deployment scripts configuration
const deploymentScripts = {
  preDeploy: [
    'npm run env:validate',
    'npm run clean:full',
    'npm run install:full',
    'npm run build:full',
  ],
  
  deploy: {
    development: [
      'npm run docker:dev',
    ],
    staging: [
      'docker-compose -f docker-compose.staging.yml down',
      'docker-compose -f docker-compose.staging.yml build --no-cache',
      'docker-compose -f docker-compose.staging.yml up -d',
    ],
    production: [
      'docker-compose down',
      'docker-compose build --no-cache',
      'docker-compose up -d',
    ],
  },
  
  postDeploy: [
    'sleep 10',
    'npm run health:check',
    'echo "✅ Deployment completed successfully"',
  ],
}

module.exports = {
  deployConfig,
  buildConfig,
  deploymentScripts,
}