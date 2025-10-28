import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import mongoose from "mongoose"
import helmet from "helmet"
import hpp from "hpp"
import mongoSanitize from "express-mongo-sanitize"

import databaseManager from "./config/database.js"
import { productionConfig, initializeProduction } from "../config/production.js"
import logger from "../utils/logger.js"
import healthChecker from "../utils/healthCheck.js"
import errorReporter from "../utils/errorReporting.js"
import analytics from "../utils/analytics.js"
import performanceMonitor from "../utils/performanceMonitor.js"
import metricsCollector from "../utils/metricsCollector.js"
import { 
  hashPassword, 
  comparePassword, 
  generateToken, 
  generateRefreshToken,
  verifyRefreshToken,
  authMiddleware
} from "./auth.js"
import User from "./models/User.js"
import GestureSample from "./models/GestureSample.js"
import Session from "./models/Session.js"
import GameResult from "./models/GameResult.js"
import StatisticsAggregator from "./utils/statisticsAggregator.js"
import DataValidator from "./utils/dataValidation.js"

// Import middleware
import {
  generalRateLimit,
  authRateLimit,
  gestureUploadRateLimit,
  gameSessionRateLimit,
  healthCheckRateLimit,
  progressiveSlowDown
} from "./middleware/rateLimiter.js"
import {
  corsOptions,
  helmetOptions,
  mongoSanitizeOptions,
  hppOptions,
  securityHeaders,
  validateRequest,
  securityLogger
} from "./middleware/security.js"
import {
  documentAPI,
  authEndpointDocs,
  gestureEndpointDocs,
  serveAPIDocs,
  getAPIStats,
  validateAPIRequest
} from "./middleware/apiDocumentation.js"

dotenv.config()

// Initialize production environment if in production
if (process.env.NODE_ENV === 'production') {
  initializeProduction()
}

const app = express()
const PORT = process.env.PORT || 5000

// Add request ID middleware for better logging
app.use((req, res, next) => {
  req.requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  res.setHeader('X-Request-ID', req.requestId)
  next()
})

// Add request logging middleware
app.use((req, res, next) => {
  const startTime = Date.now()
  
  res.on('finish', () => {
    const responseTime = Date.now() - startTime
    logger.logRequest(req, res, responseTime)
  })
  
  next()
})

// Add analytics middleware
app.use(analytics.middleware())

// Add performance monitoring middleware
app.use(performanceMonitor.monitorApiEndpoint.bind(performanceMonitor))

// Apply security middleware
app.use(helmet(helmetOptions))
app.use(cors(corsOptions))
app.use(hpp(hppOptions))
app.use(mongoSanitize(mongoSanitizeOptions))
app.use(securityHeaders)
app.use(securityLogger)
app.use(progressiveSlowDown)
app.use(generalRateLimit)

// Enhanced body parsing with better error handling and validation
app.use(express.json({ 
  limit: process.env.MAX_JSON_SIZE || "10mb",
  verify: (req, res, buf) => {
    try {
      JSON.parse(buf)
    } catch (e) {
      res.status(400).json({ 
        error: 'Invalid JSON payload',
        code: 'INVALID_JSON'
      })
      throw new Error('Invalid JSON')
    }
  }
}))

app.use(express.urlencoded({ 
  limit: process.env.MAX_URLENCODED_SIZE || "10mb", 
  extended: true,
  parameterLimit: 1000
}))

app.use(validateRequest)

// Cookie parser middleware (simple implementation)
app.use((req, res, next) => {
  req.cookies = {}
  const cookieHeader = req.headers.cookie
  if (cookieHeader) {
    cookieHeader.split(';').forEach(cookie => {
      const [name, value] = cookie.trim().split('=')
      if (name && value) {
        req.cookies[name] = decodeURIComponent(value)
      }
    })
  }
  
  // Add cookie setter method
  res.cookie = (name, value, options = {}) => {
    let cookieString = `${name}=${encodeURIComponent(value)}`
    
    if (options.maxAge) {
      cookieString += `; Max-Age=${options.maxAge / 1000}`
    }
    if (options.httpOnly) {
      cookieString += '; HttpOnly'
    }
    if (options.secure) {
      cookieString += '; Secure'
    }
    if (options.sameSite) {
      cookieString += `; SameSite=${options.sameSite}`
    }
    
    res.setHeader('Set-Cookie', cookieString)
  }
  
  res.clearCookie = (name) => {
    res.setHeader('Set-Cookie', `${name}=; Max-Age=0; Path=/`)
  }
  
  next()
})

// Initialize MongoDB connection using the database manager
const initializeDatabase = async () => {
  try {
    await databaseManager.connect()
    console.log('🎯 Database initialization completed')
  } catch (error) {
    console.error('💥 Database initialization failed:', error.message)
    process.exit(1)
  }
}

// Initialize database connection
initializeDatabase()

// Health check endpoints (before other routes)
app.get('/api/health', healthCheckRateLimit, async (req, res) => {
  try {
    const results = await healthChecker.runAllChecks()
    const statusCode = results.status === 'healthy' ? 200 : 503
    res.status(statusCode).json(results)
  } catch (error) {
    logger.error('Health check endpoint error', { error: error.message })
    res.status(503).json({
      status: 'unhealthy',
      error: 'Health check failed',
      timestamp: new Date().toISOString(),
    })
  }
})

app.get('/api/health/:check', healthCheckRateLimit, async (req, res) => {
  try {
    const { check } = req.params
    const result = await healthChecker.runCheck(check)
    const statusCode = result.status === 'healthy' ? 200 : 503
    res.status(statusCode).json(result)
  } catch (error) {
    logger.error(`Health check endpoint error for ${req.params.check}`, { error: error.message })
    res.status(404).json({
      status: 'unhealthy',
      error: `Health check '${req.params.check}' not found`,
      timestamp: new Date().toISOString(),
    })
  }
})

// Metrics endpoint for Prometheus
app.get('/api/metrics', (req, res) => {
  try {
    const format = req.query.format || 'prometheus'
    
    if (format === 'json') {
      const metrics = metricsCollector.formatJsonMetrics()
      res.json(metrics)
    } else {
      const metrics = metricsCollector.formatPrometheusMetrics()
      res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
      res.send(metrics)
    }
  } catch (error) {
    logger.error('Metrics endpoint error', { error: error.message })
    res.status(500).json({ error: 'Failed to retrieve metrics' })
  }
})

// Analytics endpoint
app.get('/api/analytics/summary', authMiddleware, async (req, res) => {
  try {
    // Only allow admin users to view analytics in production
    if (process.env.NODE_ENV === 'production') {
      const user = await User.findById(req.userId)
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' })
      }
    }
    
    const summary = analytics.getSummary()
    res.json(summary)
  } catch (error) {
    logger.error('Analytics summary endpoint error', { error: error.message })
    res.status(500).json({ error: 'Failed to retrieve analytics summary' })
  }
})

// Performance metrics endpoint
app.get('/api/performance/summary', authMiddleware, async (req, res) => {
  try {
    // Only allow admin users to view performance metrics in production
    if (process.env.NODE_ENV === 'production') {
      const user = await User.findById(req.userId)
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' })
      }
    }
    
    const summary = performanceMonitor.getSummary()
    res.json(summary)
  } catch (error) {
    logger.error('Performance summary endpoint error', { error: error.message })
    res.status(500).json({ error: 'Failed to retrieve performance summary' })
  }
})

// Error reporting endpoint
app.get('/api/errors/stats', authMiddleware, async (req, res) => {
  try {
    // Only allow admin users to view error stats in production
    if (process.env.NODE_ENV === 'production') {
      const user = await User.findById(req.userId)
      if (!user || user.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' })
      }
    }
    
    const stats = errorReporter.getErrorStats()
    const recentErrors = errorReporter.getRecentErrors(10)
    
    res.json({
      stats,
      recentErrors,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    logger.error('Error stats endpoint error', { error: error.message })
    res.status(500).json({ error: 'Failed to retrieve error statistics' })
  }
})

// API Documentation routes (before other routes)
app.get('/api/docs', serveAPIDocs)
app.get('/api/docs/stats', getAPIStats)

// Global error handling middleware
const errorHandler = (err, req, res, next) => {
  const requestId = req.requestId || 'unknown'
  
  // Report error to error reporting system
  const errorId = errorReporter.reportError(err, {
    requestId,
    url: req.url,
    method: req.method,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    userId: req.userId,
  })
  
  logger.error(`[${requestId}] Error:`, { 
    error: err.message, 
    errorId,
    stack: err.stack 
  })
  
  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(e => e.message)
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors,
      code: 'VALIDATION_ERROR'
    })
  }
  
  // Mongoose duplicate key error
  if (err.name === 'MongoError' && err.code === 11000) {
    const field = Object.keys(err.keyValue)[0]
    return res.status(409).json({ 
      error: `${field} already exists`, 
      code: 'DUPLICATE_ERROR',
      field 
    })
  }
  
  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ 
      error: 'Invalid token', 
      code: 'INVALID_TOKEN' 
    })
  }
  
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ 
      error: 'Token expired', 
      code: 'TOKEN_EXPIRED' 
    })
  }
  
  // Cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({ 
      error: 'Invalid ID format', 
      code: 'INVALID_ID' 
    })
  }
  
  // CORS error
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ 
      error: 'CORS policy violation', 
      code: 'CORS_ERROR' 
    })
  }
  
  // Default server error
  res.status(500).json({ 
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message,
    code: 'SERVER_ERROR',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  })
}

// 404 handler for undefined routes
const notFoundHandler = (req, res) => {
  res.status(404).json({ 
    error: `Route ${req.method} ${req.path} not found`,
    code: 'ROUTE_NOT_FOUND'
  })
}

// Routes

// User registration
app.post("/api/auth/register", 
  authRateLimit,
  documentAPI(authEndpointDocs.register),
  validateAPIRequest({
    body: {
      type: 'object',
      required: ['username', 'email', 'password'],
      properties: {
        username: { type: 'string', minLength: 3, maxLength: 30 },
        email: { type: 'string' },
        password: { type: 'string', minLength: 8 }
      }
    }
  }),
  async (req, res) => {
    try {
      const { username, email, password } = req.body

      // Enhanced validation using DataValidator
      const validation = DataValidator.validateUserRegistration({ username, email, password })
      if (!validation.isValid) {
        return res.status(400).json({ 
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: validation.errors
        })
      }

      // Sanitize inputs
      const sanitizedUsername = DataValidator.sanitizeInput(username)
      const sanitizedEmail = DataValidator.sanitizeInput(email.toLowerCase())

      const existingUser = await User.findOne({ 
        $or: [{ username: sanitizedUsername }, { email: sanitizedEmail }] 
      })
      
      if (existingUser) {
        const field = existingUser.username === sanitizedUsername ? 'username' : 'email'
        return res.status(409).json({ 
          error: `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`,
          code: "DUPLICATE_ERROR",
          field
        })
      }

      const hashedPassword = await hashPassword(password)

      const user = new User({
        username: sanitizedUsername,
        email: sanitizedEmail,
        password: hashedPassword,
      })

      await user.save()

      const token = generateToken(user._id)
      const refreshToken = generateRefreshToken(user._id)

      // Store refresh token in httpOnly cookie
      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      })

      // Track user registration
      analytics.trackAction({
        action: 'user_registered',
        category: 'authentication',
        userId: user._id.toString(),
        metadata: {
          username: sanitizedUsername,
          registrationMethod: 'email',
        },
      })

      res.json({ 
        id: user._id, 
        username: user.username, 
        email: user.email, 
        token,
        refreshToken: process.env.NODE_ENV === 'development' ? refreshToken : undefined
      })
    } catch (error) {
      console.error('Registration error:', error)
      res.status(500).json({ 
        error: "Registration failed",
        code: "REGISTRATION_ERROR"
      })
    }
  }
)

// User login
app.post("/api/auth/login", 
  authRateLimit,
  documentAPI(authEndpointDocs.login),
  validateAPIRequest({
    body: {
      type: 'object',
      required: ['email', 'password'],
      properties: {
        email: { type: 'string' },
        password: { type: 'string' }
      }
    }
  }),
  async (req, res) => {
    try {
      const { email, password } = req.body

      // Sanitize email input
      const sanitizedEmail = DataValidator.sanitizeInput(email.toLowerCase())

      const user = await User.findOne({ email: sanitizedEmail }).select('+password')

      if (!user) {
        return res.status(401).json({ 
          error: "Invalid credentials",
          code: "INVALID_CREDENTIALS"
        })
      }

      const isPasswordValid = await comparePassword(password, user.password)

      if (!isPasswordValid) {
        return res.status(401).json({ 
          error: "Invalid credentials",
          code: "INVALID_CREDENTIALS"
        })
      }

      // Update last login
      await user.updateLastLogin()

      const token = generateToken(user._id)
      const refreshToken = generateRefreshToken(user._id)

      // Store refresh token in httpOnly cookie
      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      })

      // Track user login
      analytics.trackAction({
        action: 'user_logged_in',
        category: 'authentication',
        userId: user._id.toString(),
        metadata: {
          loginMethod: 'email',
        },
      })

      res.json({ 
        id: user._id, 
        username: user.username, 
        email: user.email, 
        token,
        refreshToken: process.env.NODE_ENV === 'development' ? refreshToken : undefined
      })
    } catch (error) {
      console.error('Login error:', error)
      res.status(500).json({ 
        error: "Login failed",
        code: "LOGIN_ERROR"
      })
    }
  }
)

// Token refresh endpoint
app.post("/api/auth/refresh", async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken || req.body.refreshToken

    if (!refreshToken) {
      return res.status(401).json({ error: "No refresh token provided" })
    }

    const decoded = verifyRefreshToken(refreshToken)
    if (!decoded) {
      return res.status(401).json({ error: "Invalid refresh token" })
    }

    // Verify user still exists
    const user = await User.findById(decoded.userId).select("-password")
    if (!user) {
      return res.status(401).json({ error: "User not found" })
    }

    const newToken = generateToken(user._id)
    const newRefreshToken = generateRefreshToken(user._id)

    // Update refresh token cookie
    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    })

    res.json({ 
      token: newToken,
      refreshToken: newRefreshToken, // For development
      user: {
        id: user._id,
        username: user.username,
        email: user.email
      }
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Logout endpoint
app.post("/api/auth/logout", (req, res) => {
  res.clearCookie('refreshToken')
  res.json({ message: "Logged out successfully" })
})

// Get user profile
app.get("/api/auth/profile", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password")

    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    res.json(user)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Update user profile
app.put("/api/auth/profile", authMiddleware, async (req, res) => {
  try {
    const { username, email } = req.body

    await User.findByIdAndUpdate(req.userId, { username, email }, { new: true })

    res.json({ message: "Profile updated successfully" })
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

// Save gesture sample with enhanced data structure
app.post("/api/gestures/save", 
  gestureUploadRateLimit,
  authMiddleware, 
  documentAPI(gestureEndpointDocs.saveGesture),
  async (req, res) => {
    try {
      const { label, hands, metadata, timestamp } = req.body

      // Enhanced validation using DataValidator
      const validation = DataValidator.validateGestureSample({ 
        gestureLabel: label, 
        hands, 
        metadata 
      })
      
      if (!validation.isValid) {
        return res.status(400).json({ 
          error: "Gesture validation failed",
          code: "GESTURE_VALIDATION_ERROR",
          details: validation.errors
        })
      }

      // Sanitize gesture label
      const sanitizedLabel = DataValidator.sanitizeInput(label)

      // Create gesture sample with enhanced structure
      const gestureSample = new GestureSample({
        userId: req.userId,
        gestureLabel: sanitizedLabel,
        hands: hands,
        metadata: metadata || {},
        captureTimestamp: timestamp || Date.now()
      })

      await gestureSample.save()

      // Update user gesture count
      await User.findByIdAndUpdate(req.userId, {
        $inc: { 'stats.totalGestures': 1 }
      })

      // Track gesture capture
      analytics.trackGestureCapture({
        gestureLabel: sanitizedLabel,
        quality: metadata?.quality?.score || 0,
        handedness: hands?.[0]?.handedness || 'unknown',
        captureTime: responseTime,
        userId: req.userId.toString(),
      })

      res.json({ 
        id: gestureSample._id, 
        message: "Gesture sample saved successfully",
        quality: metadata?.quality?.score || 0,
        gestureLabel: sanitizedLabel
      })
    } catch (error) {
      console.error('Gesture save error:', error)
      res.status(500).json({ 
        error: "Failed to save gesture sample",
        code: "GESTURE_SAVE_ERROR"
      })
    }
  }
)

// Get gesture samples for user with enhanced filtering
app.get("/api/gestures", 
  authMiddleware, 
  documentAPI(gestureEndpointDocs.getGestures),
  async (req, res) => {
    try {
      const { label, limit = 100, offset = 0, sortBy = 'createdAt', sortOrder = 'desc' } = req.query
      
      // Validate pagination parameters
      const paginationValidation = DataValidator.validatePagination(limit, offset)
      if (!paginationValidation.isValid) {
        return res.status(400).json({
          error: "Invalid pagination parameters",
          code: "PAGINATION_ERROR",
          details: paginationValidation.errors
        })
      }
      
      // Build query with sanitized inputs
      const query = { userId: req.userId }
      if (label) {
        query.gestureLabel = DataValidator.sanitizeInput(label)
      }
      
      // Validate sort parameters
      const allowedSortFields = ['createdAt', 'gestureLabel', 'captureTimestamp']
      const sanitizedSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt'
      const sanitizedSortOrder = ['asc', 'desc'].includes(sortOrder) ? sortOrder : 'desc'
      
      // Build sort object
      const sort = {}
      sort[sanitizedSortBy] = sanitizedSortOrder === 'desc' ? -1 : 1
      
      const samples = await GestureSample.find(query)
        .sort(sort)
        .limit(paginationValidation.limit)
        .skip(paginationValidation.offset)
        .lean() // Use lean for better performance
      
      // Get total count for pagination
      const totalCount = await GestureSample.countDocuments(query)
      
      // Calculate statistics
      const stats = {
        totalSamples: totalCount,
        labelDistribution: {},
        averageQuality: 0
      }
      
      // Calculate label distribution and quality
      const allSamples = await GestureSample.find({ userId: req.userId }).lean()
      let qualitySum = 0
      let qualityCount = 0
      
      allSamples.forEach(sample => {
        stats.labelDistribution[sample.gestureLabel] = 
          (stats.labelDistribution[sample.gestureLabel] || 0) + 1
        
        if (sample.metadata?.quality?.score) {
          qualitySum += sample.metadata.quality.score
          qualityCount++
        }
      })
      
      stats.averageQuality = qualityCount > 0 ? qualitySum / qualityCount : 0

      res.json({
        samples,
        pagination: {
          total: totalCount,
          limit: paginationValidation.limit,
          offset: paginationValidation.offset,
          hasMore: totalCount > paginationValidation.offset + paginationValidation.limit
        },
        stats
      })
    } catch (error) {
      console.error('Get gestures error:', error)
      res.status(500).json({ 
        error: "Failed to retrieve gesture samples",
        code: "GESTURE_RETRIEVAL_ERROR"
      })
    }
  }
)

// Delete gesture sample
app.delete("/api/gestures/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params

    const sample = await GestureSample.findById(id)

    if (!sample || sample.userId.toString() !== req.userId.toString()) {
      return res.status(404).json({ error: "Gesture sample not found or unauthorized" })
    }

    await GestureSample.findByIdAndDelete(id)

    res.json({ 
      message: "Gesture sample deleted successfully",
      deletedId: id
    })
  } catch (error) {
    console.error('Delete gesture error:', error)
    res.status(500).json({ error: error.message })
  }
})

// Get gesture statistics for user
app.get("/api/gestures/stats", authMiddleware, async (req, res) => {
  try {
    const samples = await GestureSample.find({ userId: req.userId }).lean()
    
    const stats = {
      totalSamples: samples.length,
      labelDistribution: {},
      qualityDistribution: { high: 0, medium: 0, low: 0 },
      handednessDistribution: { Left: 0, Right: 0, Both: 0 },
      averageQuality: 0,
      recentActivity: []
    }
    
    let qualitySum = 0
    let qualityCount = 0
    
    samples.forEach(sample => {
      // Label distribution
      stats.labelDistribution[sample.gestureLabel] = 
        (stats.labelDistribution[sample.gestureLabel] || 0) + 1
      
      // Quality distribution
      const quality = sample.metadata?.quality?.score || 0
      if (quality >= 80) stats.qualityDistribution.high++
      else if (quality >= 60) stats.qualityDistribution.medium++
      else stats.qualityDistribution.low++
      
      if (quality > 0) {
        qualitySum += quality
        qualityCount++
      }
      
      // Handedness distribution
      if (sample.hands) {
        if (sample.hands.length === 1) {
          stats.handednessDistribution[sample.hands[0].handedness]++
        } else if (sample.hands.length === 2) {
          stats.handednessDistribution.Both++
        }
      }
    })
    
    stats.averageQuality = qualityCount > 0 ? qualitySum / qualityCount : 0
    
    // Recent activity (last 7 days)
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
    
    const recentSamples = samples.filter(s => new Date(s.createdAt) >= sevenDaysAgo)
    stats.recentActivity = recentSamples.map(s => ({
      date: s.createdAt,
      label: s.gestureLabel,
      quality: s.metadata?.quality?.score || 0
    }))
    
    res.json(stats)
  } catch (error) {
    console.error('Get gesture stats error:', error)
    res.status(500).json({ error: error.message })
  }
})

// Create game session
app.post("/api/sessions/create", 
  gameSessionRateLimit,
  authMiddleware, 
  documentAPI({
    summary: 'Create a new game session',
    description: 'Creates a new game session for the authenticated user',
    tags: ['Sessions'],
    security: [{ bearerAuth: [] }],
    requestBody: {
      content: {
        'application/json': {
          schema: {
            type: 'object',
            properties: {
              sessionType: { type: 'string', enum: ['practice', 'challenge', 'assessment', 'tutorial'] },
              difficulty: { type: 'string', enum: ['easy', 'medium', 'hard', 'expert'] },
              gameMode: { type: 'string', enum: ['single_gesture', 'sequence', 'speed_challenge', 'accuracy_test'] }
            }
          }
        }
      }
    },
    responses: {
      200: { description: 'Session created successfully' },
      401: { description: 'Authentication required' },
      429: { description: 'Rate limit exceeded' }
    }
  }),
  async (req, res) => {
    try {
      const { sessionType, difficulty, gameMode, settings } = req.body

      // Validate session data if provided
      if (req.body && Object.keys(req.body).length > 0) {
        const validation = DataValidator.validateSession(req.body)
        if (!validation.isValid) {
          return res.status(400).json({
            error: "Session validation failed",
            code: "SESSION_VALIDATION_ERROR",
            details: validation.errors
          })
        }
      }

      const session = new Session({
        userId: req.userId,
        sessionType: sessionType || 'practice',
        difficulty: difficulty || 'medium',
        gameMode: gameMode || 'single_gesture',
        settings: settings || {},
        status: 'active'
      })

      await session.save()

      // Update user session count
      await User.findByIdAndUpdate(req.userId, {
        $inc: { 'stats.totalSessions': 1 }
      })

      // Track game session creation
      analytics.trackAction({
        action: 'game_session_created',
        category: 'gaming',
        userId: req.userId.toString(),
        metadata: {
          sessionType: session.sessionType,
          difficulty: session.difficulty,
          gameMode: session.gameMode,
        },
      })

      res.json({ 
        session_id: session._id,
        sessionType: session.sessionType,
        difficulty: session.difficulty,
        gameMode: session.gameMode,
        status: session.status
      })
    } catch (error) {
      console.error('Session creation error:', error)
      res.status(500).json({ 
        error: "Failed to create session",
        code: "SESSION_CREATION_ERROR"
      })
    }
  }
)

// Save game result
app.post("/api/results/save", authMiddleware, async (req, res) => {
  try {
    const { session_id, question, user_answer, correct_answer, response_time } = req.body
    const is_correct = user_answer === correct_answer

    const result = new GameResult({
      sessionId: session_id,
      question,
      userAnswer: user_answer,
      correctAnswer: correct_answer,
      isCorrect: is_correct,
      responseTime: response_time,
    })

    await result.save()

    res.json({ id: result._id, is_correct })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Update session with metrics
app.put("/api/sessions/:session_id", authMiddleware, async (req, res) => {
  try {
    const { session_id } = req.params
    const { accuracy, reaction_time, steadiness } = req.body

    // Calculate dexterity score
    const dexterity_score = 100 * (0.5 * accuracy + 0.3 * reaction_time + 0.2 * steadiness)

    await Session.findByIdAndUpdate(
      session_id,
      {
        accuracy,
        reactionTime: reaction_time,
        steadiness,
        dexterityScore: dexterity_score,
      },
      { new: true },
    )

    res.json({ dexterity_score })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get user progress with enhanced statistics
app.get("/api/progress", authMiddleware, async (req, res) => {
  try {
    const { timeRange = '30' } = req.query
    
    // Calculate date filter based on time range
    let dateFilter = {}
    if (timeRange !== 'all') {
      const days = parseInt(timeRange)
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - days)
      dateFilter = { createdAt: { $gte: startDate } }
    }

    // Get sessions with date filtering
    const sessions = await Session.find({ 
      userId: req.userId,
      ...dateFilter
    }).sort({ createdAt: -1 }).limit(timeRange === 'all' ? 1000 : 100)

    // Use the enhanced statistics aggregator
    const basicStats = await StatisticsAggregator.getUserBasicStats(req.userId)
    const historicalAnalysis = await StatisticsAggregator.getHistoricalAnalysis(req.userId, [7, 30, 90])
    const performanceTrends = await StatisticsAggregator.getPerformanceTrends(req.userId, parseInt(timeRange) || 30)

    res.json({ 
      sessions, 
      stats: basicStats,
      historical: historicalAnalysis,
      trends: performanceTrends
    })
  } catch (error) {
    console.error('Progress API error:', error)
    res.status(500).json({ error: error.message })
  }
})

// Get comprehensive user statistics
app.get("/api/statistics", authMiddleware, async (req, res) => {
  try {
    const [
      basicStats,
      historicalAnalysis,
      achievementData,
      userRanking,
      dailySessionCounts
    ] = await Promise.all([
      StatisticsAggregator.getUserBasicStats(req.userId),
      StatisticsAggregator.getHistoricalAnalysis(req.userId),
      StatisticsAggregator.getAchievementData(req.userId),
      StatisticsAggregator.getUserRanking(req.userId),
      StatisticsAggregator.getDailySessionCounts(req.userId, 90)
    ])

    res.json({
      basicStats,
      historical: historicalAnalysis,
      achievements: achievementData,
      ranking: userRanking,
      dailySessions: dailySessionCounts
    })
  } catch (error) {
    console.error('Statistics API error:', error)
    res.status(500).json({ error: error.message })
  }
})

// Get achievement and milestone data
app.get("/api/achievements", authMiddleware, async (req, res) => {
  try {
    const achievementData = await StatisticsAggregator.getAchievementData(req.userId)
    const dailySessionCounts = await StatisticsAggregator.getDailySessionCounts(req.userId, 365)
    
    // Calculate current streak from daily session counts
    let currentStreak = 0
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    // Sort by date descending
    const sortedDays = dailySessionCounts.sort((a, b) => new Date(b.date) - new Date(a.date))
    
    // Check if there's a session today or yesterday
    const todaySession = sortedDays.find(day => {
      const dayDate = new Date(day.date)
      dayDate.setHours(0, 0, 0, 0)
      return dayDate.getTime() === today.getTime()
    })
    
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdaySession = sortedDays.find(day => {
      const dayDate = new Date(day.date)
      dayDate.setHours(0, 0, 0, 0)
      return dayDate.getTime() === yesterday.getTime()
    })
    
    // Start counting streak
    let checkDate = todaySession ? today : (yesterdaySession ? yesterday : null)
    
    if (checkDate) {
      for (const day of sortedDays) {
        const dayDate = new Date(day.date)
        dayDate.setHours(0, 0, 0, 0)
        
        if (dayDate.getTime() === checkDate.getTime()) {
          currentStreak++
          checkDate.setDate(checkDate.getDate() - 1)
        } else if (dayDate.getTime() < checkDate.getTime()) {
          break
        }
      }
    }

    // Generate achievements based on data
    const achievements = []
    const milestones = []

    // Session count milestones
    const sessionMilestones = [1, 5, 10, 25, 50, 100, 250, 500]
    sessionMilestones.forEach(count => {
      if (achievementData.totalSessions >= count) {
        milestones.push({
          type: 'sessions',
          title: `${count} Sessions Completed`,
          description: `You've completed ${count} practice sessions!`,
          achieved: true,
          count: count
        })
      }
    })

    // Accuracy achievements
    if (achievementData.avgAccuracy >= 95) {
      achievements.push({
        type: 'accuracy',
        title: 'Precision Master',
        description: 'Achieved 95%+ average accuracy',
        level: 'gold',
        value: achievementData.avgAccuracy
      })
    } else if (achievementData.avgAccuracy >= 85) {
      achievements.push({
        type: 'accuracy',
        title: 'Accuracy Expert',
        description: 'Achieved 85%+ average accuracy',
        level: 'silver',
        value: achievementData.avgAccuracy
      })
    } else if (achievementData.avgAccuracy >= 75) {
      achievements.push({
        type: 'accuracy',
        title: 'Getting Accurate',
        description: 'Achieved 75%+ average accuracy',
        level: 'bronze',
        value: achievementData.avgAccuracy
      })
    }

    // Speed achievements
    if (achievementData.avgReactionTime <= 500) {
      achievements.push({
        type: 'speed',
        title: 'Lightning Fast',
        description: 'Average reaction time under 500ms',
        level: 'gold',
        value: achievementData.avgReactionTime
      })
    } else if (achievementData.avgReactionTime <= 750) {
      achievements.push({
        type: 'speed',
        title: 'Quick Responder',
        description: 'Average reaction time under 750ms',
        level: 'silver',
        value: achievementData.avgReactionTime
      })
    } else if (achievementData.avgReactionTime <= 1000) {
      achievements.push({
        type: 'speed',
        title: 'Getting Faster',
        description: 'Average reaction time under 1 second',
        level: 'bronze',
        value: achievementData.avgReactionTime
      })
    }

    // Streak achievements
    if (currentStreak >= 30) {
      achievements.push({
        type: 'streak',
        title: 'Dedication Master',
        description: `${currentStreak} day practice streak!`,
        level: 'gold',
        value: currentStreak
      })
    } else if (currentStreak >= 14) {
      achievements.push({
        type: 'streak',
        title: 'Committed Learner',
        description: `${currentStreak} day practice streak!`,
        level: 'silver',
        value: currentStreak
      })
    } else if (currentStreak >= 7) {
      achievements.push({
        type: 'streak',
        title: 'Week Warrior',
        description: `${currentStreak} day practice streak!`,
        level: 'bronze',
        value: currentStreak
      })
    }

    res.json({
      achievements,
      milestones,
      currentStreak,
      totalSessions: achievementData.totalSessions,
      totalQuestions: achievementData.totalQuestions,
      questionAccuracy: achievementData.questionAccuracy
    })
  } catch (error) {
    console.error('Achievements API error:', error)
    res.status(500).json({ error: error.message })
  }
})

// Get performance trends for charts
app.get("/api/trends", authMiddleware, async (req, res) => {
  try {
    const { days = 30 } = req.query
    const trends = await StatisticsAggregator.getPerformanceTrends(req.userId, parseInt(days))
    
    res.json({ trends })
  } catch (error) {
    console.error('Trends API error:', error)
    res.status(500).json({ error: error.message })
  }
})

// Get user ranking and comparison
app.get("/api/ranking", authMiddleware, async (req, res) => {
  try {
    const ranking = await StatisticsAggregator.getUserRanking(req.userId)
    
    res.json(ranking)
  } catch (error) {
    console.error('Ranking API error:', error)
    res.status(500).json({ error: error.message })
  }
})

// Delete user account
app.delete("/api/auth/account", authMiddleware, async (req, res) => {
  try {
    await GestureSample.deleteMany({ userId: req.userId })

    const userSessions = await Session.find({ userId: req.userId })
    const sessionIds = userSessions.map((s) => s._id)

    await GameResult.deleteMany({ sessionId: { $in: sessionIds } })
    await Session.deleteMany({ userId: req.userId })
    await User.findByIdAndDelete(req.userId)

    res.json({ message: "Account deleted successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Enhanced health check with comprehensive system information
app.get("/api/health", 
  healthCheckRateLimit,
  documentAPI({
    summary: 'System health check',
    description: 'Returns comprehensive system health information including database status',
    tags: ['Health'],
    responses: {
      200: { description: 'System is healthy' },
      503: { description: 'System is unhealthy' }
    }
  }),
  async (req, res) => {
    try {
      // Get comprehensive database health info
      const dbHealth = await databaseManager.healthCheck()
      const dbInfo = await databaseManager.getConnectionInfo()
      
      // Basic system info
      const healthInfo = {
        status: dbHealth.status === 'healthy' ? "healthy" : "unhealthy",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV,
        database: {
          ...dbHealth,
          connection: dbInfo
        },
        memory: process.memoryUsage(),
        version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
        node: {
          version: process.version,
          platform: process.platform,
          arch: process.arch
        },
        security: {
          corsEnabled: true,
          helmetEnabled: true,
          rateLimitEnabled: true,
          mongoSanitizeEnabled: true
        }
      }
      
      // Return appropriate status code based on database health
      const statusCode = dbHealth.status === 'healthy' ? 200 : 503
      res.status(statusCode).json(healthInfo)
    } catch (error) {
      console.error('Health check error:', error)
      res.status(503).json({ 
        status: "unhealthy", 
        error: error.message,
        code: "HEALTH_CHECK_ERROR",
        timestamp: new Date().toISOString()
      })
    }
  }
)

// Apply error handling middleware
app.use(notFoundHandler)
app.use(errorHandler)

// Graceful shutdown is now handled by the database manager
// The database manager automatically sets up SIGTERM and SIGINT handlers

// Start server with production monitoring
const server = app.listen(PORT, () => {
  logger.info(`🚀 SignPlay backend running on http://localhost:${PORT}`)
  logger.info(`📊 Environment: ${process.env.NODE_ENV}`)
  logger.info(`🗄️  Database: Connected`)
  
  // Start periodic health checks in production
  if (process.env.NODE_ENV === 'production') {
    const healthCheckInterval = productionConfig.healthCheck.interval
    healthChecker.startPeriodicChecks(healthCheckInterval)
    logger.info(`🏥 Health checks started (interval: ${healthCheckInterval}ms)`)
  }
  
  // Log startup metrics
  logger.info('Server startup metrics', {
    port: PORT,
    nodeVersion: process.version,
    memoryUsage: process.memoryUsage(),
    uptime: process.uptime(),
  })
})

// Graceful shutdown handling
const gracefulShutdown = (signal) => {
  logger.info(`Received ${signal}, starting graceful shutdown...`)
  
  server.close(() => {
    logger.info('HTTP server closed')
    
    // Close database connection
    mongoose.connection.close(false, () => {
      logger.info('MongoDB connection closed')
      process.exit(0)
    })
  })
  
  // Force close after 30 seconds
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down')
    process.exit(1)
  }, 30000)
}

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', { error: error.message, stack: error.stack })
  gracefulShutdown('UNCAUGHT_EXCEPTION')
})

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', { reason, promise: promise.toString() })
})
