import rateLimit from "express-rate-limit"
import slowDown from "express-slow-down"

/**
 * Rate limiting middleware configurations for different API endpoints
 */

// General API rate limiter
export const generalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: {
    error: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED',
    retryAfter: '15 minutes'
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many requests from this IP, please try again later.',
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    })
  }
})

// Strict rate limiter for authentication endpoints
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 auth requests per windowMs
  message: {
    error: 'Too many authentication attempts, please try again later.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
    retryAfter: '15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Don't count successful requests
  handler: (req, res) => {
    console.warn(`Auth rate limit exceeded for IP: ${req.ip}`)
    res.status(429).json({
      error: 'Too many authentication attempts, please try again later.',
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    })
  }
})

// Rate limiter for gesture upload endpoints
export const gestureUploadRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // Limit each IP to 30 gesture uploads per minute
  message: {
    error: 'Too many gesture uploads, please slow down.',
    code: 'GESTURE_UPLOAD_RATE_LIMIT_EXCEEDED',
    retryAfter: '1 minute'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many gesture uploads, please slow down.',
      code: 'GESTURE_UPLOAD_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    })
  }
})

// Rate limiter for game session endpoints
export const gameSessionRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // Limit each IP to 60 game requests per minute
  message: {
    error: 'Too many game requests, please slow down.',
    code: 'GAME_RATE_LIMIT_EXCEEDED',
    retryAfter: '1 minute'
  },
  standardHeaders: true,
  legacyHeaders: false
})

// Slow down middleware for progressive delays
export const progressiveSlowDown = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 100, // Allow 100 requests per windowMs without delay
  delayMs: 500, // Add 500ms delay per request after delayAfter
  maxDelayMs: 20000, // Maximum delay of 20 seconds
  headers: true
})

// Rate limiter for password reset attempts
export const passwordResetRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // Limit each IP to 3 password reset attempts per hour
  message: {
    error: 'Too many password reset attempts, please try again later.',
    code: 'PASSWORD_RESET_RATE_LIMIT_EXCEEDED',
    retryAfter: '1 hour'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.warn(`Password reset rate limit exceeded for IP: ${req.ip}`)
    res.status(429).json({
      error: 'Too many password reset attempts, please try again later.',
      code: 'PASSWORD_RESET_RATE_LIMIT_EXCEEDED',
      retryAfter: Math.round(req.rateLimit.resetTime / 1000)
    })
  }
})

// Rate limiter for health check endpoint
export const healthCheckRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60, // Allow 60 health checks per minute
  message: {
    error: 'Too many health check requests.',
    code: 'HEALTH_CHECK_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false
})

// Custom rate limiter factory for specific use cases
export const createCustomRateLimit = (options = {}) => {
  const defaultOptions = {
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: {
      error: 'Rate limit exceeded',
      code: 'CUSTOM_RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false
  }

  return rateLimit({ ...defaultOptions, ...options })
}

// Rate limiter based on user authentication status
export const createUserBasedRateLimit = (authenticatedMax, unauthenticatedMax) => {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: (req) => {
      // Higher limits for authenticated users
      return req.userId ? authenticatedMax : unauthenticatedMax
    },
    message: (req) => ({
      error: req.userId 
        ? 'Rate limit exceeded for authenticated user'
        : 'Rate limit exceeded. Please login for higher limits.',
      code: 'USER_BASED_RATE_LIMIT_EXCEEDED'
    }),
    standardHeaders: true,
    legacyHeaders: false
  })
}

export default {
  generalRateLimit,
  authRateLimit,
  gestureUploadRateLimit,
  gameSessionRateLimit,
  progressiveSlowDown,
  passwordResetRateLimit,
  healthCheckRateLimit,
  createCustomRateLimit,
  createUserBasedRateLimit
}