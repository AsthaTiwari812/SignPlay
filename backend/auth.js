import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-in-production"
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "your-refresh-secret-key-change-in-production"

export const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10)
  return bcrypt.hash(password, salt)
}

export const comparePassword = async (password, hash) => {
  return bcrypt.compare(password, hash)
}

export const generateToken = (userId) => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "15m" }) // Shorter expiry for access token
}

export const generateRefreshToken = (userId) => {
  return jwt.sign({ userId }, JWT_REFRESH_SECRET, { expiresIn: "7d" })
}

export const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET)
  } catch (error) {
    return null
  }
}

export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET)
  } catch (error) {
    return null
  }
}

export const isTokenExpired = (token) => {
  try {
    const decoded = jwt.decode(token)
    if (!decoded || !decoded.exp) return true
    return decoded.exp * 1000 < Date.now()
  } catch {
    return true
  }
}

export const getTokenExpiryTime = (token) => {
  try {
    const decoded = jwt.decode(token)
    return decoded?.exp ? decoded.exp * 1000 : null
  } catch {
    return null
  }
}

export const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization
  
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided" })
  }

  const token = authHeader.split(" ")[1]

  if (!token) {
    return res.status(401).json({ error: "No token provided" })
  }

  // Check if token is expired
  if (isTokenExpired(token)) {
    return res.status(401).json({ error: "Token expired" })
  }

  const decoded = verifyToken(token)
  if (!decoded) {
    return res.status(401).json({ error: "Invalid token" })
  }

  req.userId = decoded.userId
  req.tokenExp = decoded.exp
  next()
}

// Optional middleware for routes that can work with or without authentication
export const optionalAuthMiddleware = (req, res, next) => {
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
}

// Rate limiting for authentication endpoints
const authAttempts = new Map()

export const authRateLimit = (maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress
    const now = Date.now()
    
    if (!authAttempts.has(ip)) {
      authAttempts.set(ip, { count: 1, resetTime: now + windowMs })
      return next()
    }
    
    const attempts = authAttempts.get(ip)
    
    if (now > attempts.resetTime) {
      // Reset the counter
      authAttempts.set(ip, { count: 1, resetTime: now + windowMs })
      return next()
    }
    
    if (attempts.count >= maxAttempts) {
      return res.status(429).json({ 
        error: "Too many authentication attempts. Please try again later." 
      })
    }
    
    attempts.count++
    next()
  }
}

// Clean up expired rate limit entries periodically
setInterval(() => {
  const now = Date.now()
  for (const [ip, attempts] of authAttempts.entries()) {
    if (now > attempts.resetTime) {
      authAttempts.delete(ip)
    }
  }
}, 5 * 60 * 1000) // Clean up every 5 minutes
