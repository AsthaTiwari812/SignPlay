import helmet from "helmet"
import cors from "cors"
import hpp from "hpp"
import mongoSanitize from "express-mongo-sanitize"

/**
 * Security middleware configurations
 */

// Enhanced CORS configuration
export const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true)
    
    const allowedOrigins = [
      process.env.CORS_ORIGIN || process.env.FRONTEND_URL || "http://localhost:3000",
      "http://localhost:3000",
      "http://localhost:3001", // For development
      "http://localhost:3002", // Additional dev port
      "https://signplay.app", // Production domain
      "https://www.signplay.app", // Production www domain
      "https://signplay-staging.app" // Staging domain
    ]
    
    // In development, allow any localhost origin
    if (process.env.NODE_ENV === 'development') {
      if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
        return callback(null, true)
      }
    }
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      console.warn(`CORS blocked origin: ${origin}`)
      callback(new Error('Not allowed by CORS'))
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Request-ID',
    'X-API-Key',
    'X-Client-Version',
    'Accept',
    'Origin',
    'User-Agent'
  ],
  exposedHeaders: [
    'X-Request-ID',
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-RateLimit-Reset'
  ],
  maxAge: 86400, // 24 hours
  preflightContinue: false,
  optionsSuccessStatus: 204
}

// Helmet security configuration
export const helmetOptions = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'", "https://api.signplay.app"],
      mediaSrc: ["'self'", "blob:"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false, // Disable for camera access
  crossOriginResourcePolicy: { policy: "cross-origin" },
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  frameguard: { action: 'deny' },
  xssFilter: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
}

// MongoDB injection protection
export const mongoSanitizeOptions = {
  replaceWith: '_',
  onSanitize: ({ req, key }) => {
    console.warn(`Sanitized key: ${key} in request from IP: ${req.ip}`)
  }
}

// HTTP Parameter Pollution protection
export const hppOptions = {
  whitelist: [
    'sort',
    'fields',
    'page',
    'limit',
    'filter',
    'gestureLabel',
    'sessionType',
    'difficulty'
  ]
}

// Request size limits
export const requestSizeLimits = {
  json: { limit: process.env.MAX_JSON_SIZE || '10mb' },
  urlencoded: { 
    limit: process.env.MAX_URLENCODED_SIZE || '10mb',
    extended: true,
    parameterLimit: 1000
  },
  raw: { limit: process.env.MAX_RAW_SIZE || '50mb' }
}

// Security headers middleware
export const securityHeaders = (req, res, next) => {
  // Remove server information
  res.removeHeader('X-Powered-By')
  
  // Add custom security headers
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-XSS-Protection', '1; mode=block')
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=self, microphone=(), geolocation=(), payment=()')
  
  // Add API version header
  res.setHeader('X-API-Version', process.env.API_VERSION || '1.0.0')
  
  next()
}

// Request validation middleware
export const validateRequest = (req, res, next) => {
  // Check for required headers in production
  if (process.env.NODE_ENV === 'production') {
    const userAgent = req.get('User-Agent')
    if (!userAgent || userAgent.length < 10) {
      return res.status(400).json({
        error: 'Invalid or missing User-Agent header',
        code: 'INVALID_USER_AGENT'
      })
    }
  }
  
  // Validate content type for POST/PUT requests
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentType = req.get('Content-Type')
    if (!contentType || (!contentType.includes('application/json') && !contentType.includes('multipart/form-data'))) {
      return res.status(400).json({
        error: 'Invalid Content-Type header',
        code: 'INVALID_CONTENT_TYPE'
      })
    }
  }
  
  next()
}

// IP whitelist middleware (for admin endpoints)
export const createIPWhitelist = (allowedIPs = []) => {
  return (req, res, next) => {
    const clientIP = req.ip || req.connection.remoteAddress
    
    // In development, allow all IPs
    if (process.env.NODE_ENV === 'development') {
      return next()
    }
    
    // Check if IP is in whitelist
    const isAllowed = allowedIPs.some(ip => {
      if (ip.includes('/')) {
        // CIDR notation support would require additional library
        return false
      }
      return clientIP === ip
    })
    
    if (!isAllowed) {
      console.warn(`Blocked request from non-whitelisted IP: ${clientIP}`)
      return res.status(403).json({
        error: 'Access denied from this IP address',
        code: 'IP_NOT_WHITELISTED'
      })
    }
    
    next()
  }
}

// API key validation middleware
export const validateAPIKey = (req, res, next) => {
  const apiKey = req.get('X-API-Key')
  const validAPIKeys = process.env.API_KEYS ? process.env.API_KEYS.split(',') : []
  
  // Skip API key validation in development
  if (process.env.NODE_ENV === 'development') {
    return next()
  }
  
  if (!apiKey) {
    return res.status(401).json({
      error: 'API key required',
      code: 'API_KEY_REQUIRED'
    })
  }
  
  if (!validAPIKeys.includes(apiKey)) {
    console.warn(`Invalid API key attempt from IP: ${req.ip}`)
    return res.status(401).json({
      error: 'Invalid API key',
      code: 'INVALID_API_KEY'
    })
  }
  
  next()
}

// Request logging middleware with security focus
export const securityLogger = (req, res, next) => {
  const startTime = Date.now()
  const requestId = req.headers['x-request-id'] || Math.random().toString(36).substr(2, 9)
  
  req.requestId = requestId
  res.setHeader('X-Request-ID', requestId)
  
  // Log security-relevant information
  const logData = {
    requestId,
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString(),
    userId: req.userId || null
  }
  
  // Log suspicious patterns
  const suspiciousPatterns = [
    /\.\./,  // Directory traversal
    /<script/i,  // XSS attempts
    /union.*select/i,  // SQL injection
    /javascript:/i,  // JavaScript injection
    /eval\(/i,  // Code injection
    /exec\(/i   // Command injection
  ]
  
  const isSuspicious = suspiciousPatterns.some(pattern => 
    pattern.test(req.url) || 
    pattern.test(JSON.stringify(req.body)) ||
    pattern.test(JSON.stringify(req.query))
  )
  
  if (isSuspicious) {
    console.warn('🚨 Suspicious request detected:', logData)
  } else if (process.env.NODE_ENV === 'development') {
    console.log(`[${requestId}] ${req.method} ${req.url}`)
  }
  
  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - startTime
    const responseLog = {
      ...logData,
      statusCode: res.statusCode,
      duration: `${duration}ms`
    }
    
    if (res.statusCode >= 400) {
      console.warn('⚠️  Error response:', responseLog)
    }
  })
  
  next()
}

export default {
  corsOptions,
  helmetOptions,
  mongoSanitizeOptions,
  hppOptions,
  requestSizeLimits,
  securityHeaders,
  validateRequest,
  createIPWhitelist,
  validateAPIKey,
  securityLogger
}