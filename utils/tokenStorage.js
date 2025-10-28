// Secure token storage utilities

const TOKEN_KEY = "signplay_token"
const REFRESH_TOKEN_KEY = "signplay_refresh_token"
const USER_KEY = "signplay_user"

// Check if we're in a browser environment
const isBrowser = typeof window !== "undefined"

export const tokenStorage = {
  // Get token from storage
  getToken: () => {
    if (!isBrowser) return null
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch (error) {
      console.error("Error getting token:", error)
      return null
    }
  },

  // Set token in storage
  setToken: (token) => {
    if (!isBrowser) return
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token)
      } else {
        localStorage.removeItem(TOKEN_KEY)
      }
    } catch (error) {
      console.error("Error setting token:", error)
    }
  },

  // Get refresh token from storage
  getRefreshToken: () => {
    if (!isBrowser) return null
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY)
    } catch (error) {
      console.error("Error getting refresh token:", error)
      return null
    }
  },

  // Set refresh token in storage
  setRefreshToken: (refreshToken) => {
    if (!isBrowser) return
    try {
      if (refreshToken) {
        localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
      } else {
        localStorage.removeItem(REFRESH_TOKEN_KEY)
      }
    } catch (error) {
      console.error("Error setting refresh token:", error)
    }
  },

  // Get user data from storage
  getUser: () => {
    if (!isBrowser) return null
    try {
      const userData = localStorage.getItem(USER_KEY)
      return userData ? JSON.parse(userData) : null
    } catch (error) {
      console.error("Error getting user data:", error)
      return null
    }
  },

  // Set user data in storage
  setUser: (user) => {
    if (!isBrowser) return
    try {
      if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user))
      } else {
        localStorage.removeItem(USER_KEY)
      }
    } catch (error) {
      console.error("Error setting user data:", error)
    }
  },

  // Clear all auth data
  clearAll: () => {
    if (!isBrowser) return
    try {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(REFRESH_TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
    } catch (error) {
      console.error("Error clearing auth data:", error)
    }
  },

  // Check if token exists
  hasToken: () => {
    return !!tokenStorage.getToken()
  },

  // Check if refresh token exists
  hasRefreshToken: () => {
    return !!tokenStorage.getRefreshToken()
  }
}

// JWT token utilities
export const jwtUtils = {
  // Decode JWT token (without verification)
  decode: (token) => {
    if (!token) return null
    try {
      const parts = token.split('.')
      if (parts.length !== 3) return null
      
      const payload = parts[1]
      const decoded = JSON.parse(atob(payload))
      return decoded
    } catch (error) {
      console.error("Error decoding token:", error)
      return null
    }
  },

  // Check if token is expired
  isExpired: (token) => {
    const decoded = jwtUtils.decode(token)
    if (!decoded || !decoded.exp) return true
    
    const now = Math.floor(Date.now() / 1000)
    return decoded.exp < now
  },

  // Get token expiration time
  getExpirationTime: (token) => {
    const decoded = jwtUtils.decode(token)
    return decoded?.exp ? decoded.exp * 1000 : null
  },

  // Get time until token expires (in milliseconds)
  getTimeUntilExpiry: (token) => {
    const expirationTime = jwtUtils.getExpirationTime(token)
    if (!expirationTime) return 0
    
    return Math.max(0, expirationTime - Date.now())
  },

  // Check if token expires within a certain time (in milliseconds)
  expiresWithin: (token, timeMs) => {
    const timeUntilExpiry = jwtUtils.getTimeUntilExpiry(token)
    return timeUntilExpiry <= timeMs
  }
}

export default tokenStorage