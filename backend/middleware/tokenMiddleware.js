import { 
  verifyToken, 
  verifyRefreshToken, 
  generateToken, 
  generateRefreshToken,
  isTokenExpired,
  getTokenExpiryTime 
} from "../auth.js"
import User from "../models/User.js"

// Enhanced authentication middleware with automatic token refresh
export const enhancedAuthMiddleware = (options = {}) => {
  const { 
    allowExpiredToken = false,
    autoRefresh = true,
    requireRefreshToken = false 
  } = options

  return async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization
      
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "No token provided" })
      }

      const token = authHeader.split(" ")[1]

      if (!token) {
        return res.status(401).json({ error: "No token provided" })
      }

      // Check if token is expired
      const tokenExpired = isTokenExpired(token)
      
      if (tokenExpired && !allowExpiredToken) {
        // Try to refresh token if auto-refresh is enabled
        if (autoRefresh) {
          const refreshToken = req.cookies.refreshToken || req.body.refreshToken
          
          if (refreshToken) {
            try {
              const refreshDecoded = verifyRefreshToken(refreshToken)
              if (refreshDecoded) {
                // Generate new tokens
                const newToken = generateToken(refreshDecoded.userId)
                const newRefreshToken = generateRefreshToken(refreshDecoded.userId)
                
                // Verify user still exists
                const user = await User.findById(refreshDecoded.userId).select("-password")
                if (!user) {
                  return res.status(401).json({ error: "User not found" })
                }

                // Set new refresh token cookie
                res.cookie('refreshToken', newRefreshToken, {
                  httpOnly: true,
                  secure: process.env.NODE_ENV === 'production',
                  sameSite: 'strict',
                  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
                })

                // Add new token to response headers for client to use
                res.setHeader('X-New-Token', newToken)
                res.setHeader('X-Token-Refreshed', 'true')

                req.userId = refreshDecoded.userId
                req.tokenExp = getTokenExpiryTime(newToken)
                req.tokenRefreshed = true
                req.newToken = newToken
                
                return next()
              }
            } catch (refreshError) {
              console.error("Token refresh failed:", refreshError)
            }
          }
        }
        
        return res.status(401).json({ 
          error: "Token expired",
          code: "TOKEN_EXPIRED"
        })
      }

      // Verify token if not expired or if expired tokens are allowed
      const decoded = verifyToken(token)
      if (!decoded && !allowExpiredToken) {
        return res.status(401).json({ error: "Invalid token" })
      }

      // Check if refresh token is required
      if (requireRefreshToken) {
        const refreshToken = req.cookies.refreshToken || req.body.refreshToken
        if (!refreshToken || !verifyRefreshToken(refreshToken)) {
          return res.status(401).json({ error: "Valid refresh token required" })
        }
      }

      req.userId = decoded.userId
      req.tokenExp = decoded.exp
      req.tokenExpired = tokenExpired
      
      next()
    } catch (error) {
      console.error("Auth middleware error:", error)
      res.status(500).json({ error: "Authentication error" })
    }
  }
}

// Middleware to check token expiry and warn client
export const tokenExpiryMiddleware = (warningThresholdMs = 5 * 60 * 1000) => {
  return (req, res, next) => {
    if (req.tokenExp) {
      const expiryTime = req.tokenExp * 1000
      const timeUntilExpiry = expiryTime - Date.now()
      
      if (timeUntilExpiry <= warningThresholdMs && timeUntilExpiry > 0) {
        res.setHeader('X-Token-Expires-Soon', 'true')
        res.setHeader('X-Token-Expires-In', Math.floor(timeUntilExpiry / 1000))
      }
    }
    next()
  }
}

// Middleware for optional authentication (doesn't fail if no token)
export const optionalEnhancedAuthMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1]
      
      if (token && !isTokenExpired(token)) {
        const decoded = verifyToken(token)
        if (decoded) {
          req.userId = decoded.userId
          req.tokenExp = decoded.exp
        }
      }
    }
    
    next()
  } catch (error) {
    // Don't fail on optional auth errors
    console.error("Optional auth middleware error:", error)
    next()
  }
}

// Rate limiting specifically for token refresh endpoints
const refreshAttempts = new Map()

export const refreshRateLimit = (maxAttempts = 10, windowMs = 15 * 60 * 1000) => {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress
    const now = Date.now()
    
    if (!refreshAttempts.has(ip)) {
      refreshAttempts.set(ip, { count: 1, resetTime: now + windowMs })
      return next()
    }
    
    const attempts = refreshAttempts.get(ip)
    
    if (now > attempts.resetTime) {
      refreshAttempts.set(ip, { count: 1, resetTime: now + windowMs })
      return next()
    }
    
    if (attempts.count >= maxAttempts) {
      return res.status(429).json({ 
        error: "Too many token refresh attempts. Please try again later.",
        retryAfter: Math.ceil((attempts.resetTime - now) / 1000)
      })
    }
    
    attempts.count++
    next()
  }
}

// Clean up expired rate limit entries
setInterval(() => {
  const now = Date.now()
  for (const [ip, attempts] of refreshAttempts.entries()) {
    if (now > attempts.resetTime) {
      refreshAttempts.delete(ip)
    }
  }
}, 5 * 60 * 1000) // Clean up every 5 minutes

export default {
  enhancedAuthMiddleware,
  tokenExpiryMiddleware,
  optionalEnhancedAuthMiddleware,
  refreshRateLimit
}