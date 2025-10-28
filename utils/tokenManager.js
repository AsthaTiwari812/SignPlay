import { tokenStorage, jwtUtils } from "./tokenStorage"
import { API_BASE_URL } from "./api"

class TokenManager {
  constructor() {
    this.refreshPromise = null
    this.refreshTimer = null
    this.listeners = new Set()
    
    // Start monitoring token expiry
    this.startTokenMonitoring()
  }

  // Add event listener for token events
  addEventListener(callback) {
    this.listeners.add(callback)
    return () => this.listeners.delete(callback)
  }

  // Emit events to listeners
  emit(event, data) {
    this.listeners.forEach(callback => {
      try {
        callback(event, data)
      } catch (error) {
        console.error("Token event listener error:", error)
      }
    })
  }

  // Start monitoring token expiry
  startTokenMonitoring() {
    this.scheduleTokenRefresh()
    
    // Check every minute
    this.refreshTimer = setInterval(() => {
      this.scheduleTokenRefresh()
    }, 60 * 1000)
  }

  // Stop monitoring
  stopTokenMonitoring() {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer)
      this.refreshTimer = null
    }
  }

  // Schedule token refresh based on expiry time
  scheduleTokenRefresh() {
    const token = tokenStorage.getToken()
    if (!token) return

    const timeUntilExpiry = jwtUtils.getTimeUntilExpiry(token)
    
    // Refresh if token expires within 5 minutes
    if (timeUntilExpiry <= 5 * 60 * 1000 && timeUntilExpiry > 0) {
      this.refreshToken()
    }
  }

  // Refresh token
  async refreshToken() {
    // Prevent multiple simultaneous refresh attempts
    if (this.refreshPromise) {
      return this.refreshPromise
    }

    this.refreshPromise = this._performRefresh()
    
    try {
      const result = await this.refreshPromise
      this.emit('tokenRefreshed', result)
      return result
    } catch (error) {
      this.emit('tokenRefreshFailed', error)
      throw error
    } finally {
      this.refreshPromise = null
    }
  }

  // Perform the actual token refresh
  async _performRefresh() {
    try {
      const refreshToken = tokenStorage.getRefreshToken()
      if (!refreshToken) {
        throw new Error("No refresh token available")
      }

      this.emit('tokenRefreshStarted')

      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        credentials: 'include'
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Token refresh failed")
      }

      const { token: newToken, refreshToken: newRefreshToken, user: userData } = data
      
      // Update stored tokens
      tokenStorage.setToken(newToken)
      if (newRefreshToken) {
        tokenStorage.setRefreshToken(newRefreshToken)
      }
      if (userData) {
        tokenStorage.setUser(userData)
      }

      return {
        token: newToken,
        refreshToken: newRefreshToken,
        user: userData
      }
    } catch (error) {
      console.error("Token refresh failed:", error)
      
      // Clear tokens on refresh failure
      tokenStorage.clearAll()
      this.emit('tokenCleared')
      
      throw error
    }
  }

  // Check if token is valid and not expired
  isTokenValid() {
    const token = tokenStorage.getToken()
    return token && !jwtUtils.isExpired(token)
  }

  // Check if token needs refresh soon
  needsRefresh(thresholdMs = 5 * 60 * 1000) {
    const token = tokenStorage.getToken()
    return token && jwtUtils.expiresWithin(token, thresholdMs)
  }

  // Get token with automatic refresh if needed
  async getValidToken() {
    const token = tokenStorage.getToken()
    
    if (!token) {
      throw new Error("No token available")
    }

    if (jwtUtils.isExpired(token)) {
      // Token is expired, try to refresh
      const result = await this.refreshToken()
      return result.token
    }

    if (this.needsRefresh()) {
      // Token expires soon, refresh proactively
      try {
        const result = await this.refreshToken()
        return result.token
      } catch (error) {
        // If refresh fails but token is still valid, return current token
        if (!jwtUtils.isExpired(token)) {
          return token
        }
        throw error
      }
    }

    return token
  }

  // Clear all tokens and stop monitoring
  clearTokens() {
    tokenStorage.clearAll()
    this.stopTokenMonitoring()
    this.emit('tokenCleared')
  }

  // Get token info
  getTokenInfo() {
    const token = tokenStorage.getToken()
    if (!token) return null

    return {
      token,
      decoded: jwtUtils.decode(token),
      isExpired: jwtUtils.isExpired(token),
      expirationTime: jwtUtils.getExpirationTime(token),
      timeUntilExpiry: jwtUtils.getTimeUntilExpiry(token),
      needsRefresh: this.needsRefresh()
    }
  }
}

// Create singleton instance
const tokenManager = new TokenManager()

export default tokenManager

// Export individual methods for convenience
export const {
  refreshToken,
  isTokenValid,
  needsRefresh,
  getValidToken,
  clearTokens,
  getTokenInfo,
  addEventListener
} = tokenManager