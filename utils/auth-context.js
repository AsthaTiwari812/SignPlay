"use client"

import { createContext, useContext, useState, useEffect, useCallback } from "react"
import { API_BASE_URL } from "./api"
import { tokenStorage, jwtUtils } from "./tokenStorage"

const AuthContext = createContext()

// Authentication error types for better error handling
export const AUTH_ERRORS = {
  INVALID_CREDENTIALS: 'Invalid credentials',
  USER_EXISTS: 'Username or email already exists',
  WEAK_PASSWORD: 'Password must be at least 8 characters with uppercase, lowercase, and number',
  MISSING_FIELDS: 'Missing required fields',
  TOKEN_EXPIRED: 'Session expired. Please login again.',
  TOKEN_INVALID: 'Invalid token. Please login again.',
  NETWORK_ERROR: 'Network error. Please check your connection.',
  SERVER_ERROR: 'Server error. Please try again later.',
  RATE_LIMITED: 'Too many attempts. Please try again later.',
  USER_NOT_FOUND: 'User not found',
  UNAUTHORIZED: 'Unauthorized access'
}

// Map backend error messages to user-friendly messages
const mapErrorMessage = (errorMessage) => {
  if (!errorMessage) return AUTH_ERRORS.SERVER_ERROR
  
  const message = errorMessage.toLowerCase()
  
  if (message.includes('invalid credentials')) return AUTH_ERRORS.INVALID_CREDENTIALS
  if (message.includes('username or email already exists')) return AUTH_ERRORS.USER_EXISTS
  if (message.includes('password must')) return AUTH_ERRORS.WEAK_PASSWORD
  if (message.includes('missing required fields')) return AUTH_ERRORS.MISSING_FIELDS
  if (message.includes('token expired') || message.includes('expired')) return AUTH_ERRORS.TOKEN_EXPIRED
  if (message.includes('invalid token')) return AUTH_ERRORS.TOKEN_INVALID
  if (message.includes('too many attempts')) return AUTH_ERRORS.RATE_LIMITED
  if (message.includes('user not found')) return AUTH_ERRORS.USER_NOT_FOUND
  if (message.includes('unauthorized')) return AUTH_ERRORS.UNAUTHORIZED
  
  return errorMessage // Return original message if no mapping found
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Token refresh promise to prevent multiple simultaneous refreshes
  const [refreshPromise, setRefreshPromise] = useState(null)

  // Refresh token before expiration
  const refreshTokenIfNeeded = useCallback(async () => {
    // Prevent multiple simultaneous refresh attempts
    if (refreshPromise) {
      return refreshPromise
    }

    const token = tokenStorage.getToken()
    const refreshTokenValue = tokenStorage.getRefreshToken()
    
    // If no token at all, logout
    if (!token) {
      if (refreshTokenValue) {
        try {
          const promise = refreshAccessToken()
          setRefreshPromise(promise)
          const result = await promise
          setRefreshPromise(null)
          return result
        } catch (error) {
          setRefreshPromise(null)
          logout()
          return false
        }
      } else {
        logout()
        return false
      }
    }
    
    // If token is expired, try to refresh
    if (jwtUtils.isExpired(token)) {
      if (refreshTokenValue) {
        try {
          const promise = refreshAccessToken()
          setRefreshPromise(promise)
          const result = await promise
          setRefreshPromise(null)
          return result
        } catch (error) {
          setRefreshPromise(null)
          logout()
          return false
        }
      } else {
        logout()
        return false
      }
    }
    
    // Check if token expires in next 5 minutes and refresh proactively
    if (jwtUtils.expiresWithin(token, 5 * 60 * 1000)) {
      if (refreshTokenValue) {
        try {
          const promise = refreshAccessToken()
          setRefreshPromise(promise)
          const result = await promise
          setRefreshPromise(null)
          return result
        } catch (error) {
          // If refresh fails but token is still valid, continue with current token
          setRefreshPromise(null)
          console.warn('Proactive token refresh failed, continuing with current token:', error)
          return true
        }
      }
    }
    
    return true
  }, [refreshPromise])

  // Refresh access token using refresh token
  const refreshAccessToken = async () => {
    try {
      const refreshTokenValue = tokenStorage.getRefreshToken()
      if (!refreshTokenValue) {
        throw new Error("No refresh token available")
      }

      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ refreshToken: refreshTokenValue }),
        credentials: 'include'
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = mapErrorMessage(errorData.error || `HTTP ${response.status}`)
        throw new Error(errorMessage)
      }

      const data = await response.json()
      const { token: newToken, refreshToken: newRefreshToken, user: userData } = data
      
      if (!newToken) {
        throw new Error("No token received from refresh endpoint")
      }
      
      tokenStorage.setToken(newToken)
      if (newRefreshToken) {
        tokenStorage.setRefreshToken(newRefreshToken)
      }
      if (userData) {
        tokenStorage.setUser(userData)
        setUser(userData)
      }

      return true
    } catch (error) {
      console.error("Token refresh failed:", error)
      tokenStorage.clearAll()
      setUser(null)
      setError(error.message)
      throw error
    }
  }

  // Validate token with backend
  const validateToken = async (token) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
        headers: { 
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        credentials: 'include'
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = mapErrorMessage(errorData.error || 'Token validation failed')
        throw new Error(errorMessage)
      }
      
      return await response.json()
    } catch (error) {
      console.error('Token validation failed:', error)
      setError(error.message)
      throw error
    }
  }

  useEffect(() => {
    const initAuth = async () => {
      const token = tokenStorage.getToken()
      const userData = tokenStorage.getUser()
      
      if (token && userData && !jwtUtils.isExpired(token)) {
        try {
          // Validate token with backend
          const validatedUser = await validateToken(token)
          setUser(validatedUser)
        } catch (error) {
          console.error('Token validation failed:', error)
          logout()
        }
      } else if (token && jwtUtils.isExpired(token)) {
        // Try to refresh if token is expired but we have a refresh token
        try {
          await refreshTokenIfNeeded()
        } catch (error) {
          console.error('Token refresh failed during init:', error)
          logout()
        }
      }
      setLoading(false)
    }

    initAuth()
  }, [refreshTokenIfNeeded])

  const login = async (email, password) => {
    try {
      setError(null)
      setLoading(true)

      // Validate input
      if (!email || !password) {
        throw new Error(AUTH_ERRORS.MISSING_FIELDS)
      }

      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        credentials: 'include'
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = mapErrorMessage(errorData.error || "Login failed")
        throw new Error(errorMessage)
      }

      const data = await response.json()
      const { token, refreshToken, ...userData } = data

      if (!token) {
        throw new Error("No authentication token received")
      }

      tokenStorage.setToken(token)
      tokenStorage.setUser(userData)
      if (refreshToken) {
        tokenStorage.setRefreshToken(refreshToken)
      }
      setUser(userData)
    } catch (error) {
      const errorMessage = error.name === 'TypeError' && error.message.includes('fetch') 
        ? AUTH_ERRORS.NETWORK_ERROR 
        : error.message
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const register = async (username, email, password) => {
    try {
      setError(null)
      setLoading(true)

      // Validate input
      if (!username || !email || !password) {
        throw new Error(AUTH_ERRORS.MISSING_FIELDS)
      }

      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          username: username.trim(), 
          email: email.trim().toLowerCase(), 
          password 
        }),
        credentials: 'include'
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = mapErrorMessage(errorData.error || "Registration failed")
        throw new Error(errorMessage)
      }

      const data = await response.json()
      const { token, refreshToken, ...userData } = data

      if (!token) {
        throw new Error("No authentication token received")
      }

      tokenStorage.setToken(token)
      tokenStorage.setUser(userData)
      if (refreshToken) {
        tokenStorage.setRefreshToken(refreshToken)
      }
      setUser(userData)
    } catch (error) {
      const errorMessage = error.name === 'TypeError' && error.message.includes('fetch') 
        ? AUTH_ERRORS.NETWORK_ERROR 
        : error.message
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      // Call logout endpoint to clear refresh token cookie
      const token = tokenStorage.getToken()
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include'
      })
    } catch (error) {
      console.error("Logout error:", error)
      // Continue with logout even if API call fails
    } finally {
      tokenStorage.clearAll()
      setUser(null)
      setError(null)
      setRefreshPromise(null)
    }
  }

  const updateProfile = async (username, email) => {
    try {
      setError(null)
      
      // Validate input
      if (!username || !email) {
        throw new Error(AUTH_ERRORS.MISSING_FIELDS)
      }

      // Ensure we have a valid token
      const isTokenValid = await refreshTokenIfNeeded()
      if (!isTokenValid) {
        throw new Error(AUTH_ERRORS.TOKEN_EXPIRED)
      }

      const token = tokenStorage.getToken()
      const response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          username: username.trim(), 
          email: email.trim().toLowerCase() 
        }),
        credentials: 'include'
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = mapErrorMessage(errorData.error || "Update failed")
        throw new Error(errorMessage)
      }

      // Fetch updated user data
      const updatedUser = await validateToken(token)
      tokenStorage.setUser(updatedUser)
      setUser(updatedUser)
    } catch (error) {
      const errorMessage = error.name === 'TypeError' && error.message.includes('fetch') 
        ? AUTH_ERRORS.NETWORK_ERROR 
        : error.message
      setError(errorMessage)
      throw new Error(errorMessage)
    }
  }

  const changePassword = async (currentPassword, newPassword) => {
    try {
      setError(null)
      
      // Validate input
      if (!currentPassword || !newPassword) {
        throw new Error(AUTH_ERRORS.MISSING_FIELDS)
      }

      // Ensure we have a valid token
      const isTokenValid = await refreshTokenIfNeeded()
      if (!isTokenValid) {
        throw new Error(AUTH_ERRORS.TOKEN_EXPIRED)
      }

      const token = tokenStorage.getToken()
      const response = await fetch(`${API_BASE_URL}/api/auth/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          currentPassword, 
          newPassword 
        }),
        credentials: 'include'
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = mapErrorMessage(errorData.error || "Password change failed")
        throw new Error(errorMessage)
      }
    } catch (error) {
      const errorMessage = error.name === 'TypeError' && error.message.includes('fetch') 
        ? AUTH_ERRORS.NETWORK_ERROR 
        : error.message
      setError(errorMessage)
      throw new Error(errorMessage)
    }
  }

  const exportData = async () => {
    try {
      setError(null)
      
      // Ensure we have a valid token
      const isTokenValid = await refreshTokenIfNeeded()
      if (!isTokenValid) {
        throw new Error(AUTH_ERRORS.TOKEN_EXPIRED)
      }

      const token = tokenStorage.getToken()
      const response = await fetch(`${API_BASE_URL}/api/auth/export-data`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include'
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = mapErrorMessage(errorData.error || "Data export failed")
        throw new Error(errorMessage)
      }

      return await response.json()
    } catch (error) {
      const errorMessage = error.name === 'TypeError' && error.message.includes('fetch') 
        ? AUTH_ERRORS.NETWORK_ERROR 
        : error.message
      setError(errorMessage)
      throw new Error(errorMessage)
    }
  }

  const deleteAccount = async () => {
    try {
      setError(null)
      
      // Ensure we have a valid token
      const isTokenValid = await refreshTokenIfNeeded()
      if (!isTokenValid) {
        throw new Error(AUTH_ERRORS.TOKEN_EXPIRED)
      }

      const token = tokenStorage.getToken()
      const response = await fetch(`${API_BASE_URL}/api/auth/account`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include'
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const errorMessage = mapErrorMessage(errorData.error || "Delete failed")
        throw new Error(errorMessage)
      }

      // Account deleted successfully, logout
      await logout()
    } catch (error) {
      const errorMessage = error.name === 'TypeError' && error.message.includes('fetch') 
        ? AUTH_ERRORS.NETWORK_ERROR 
        : error.message
      setError(errorMessage)
      throw new Error(errorMessage)
    }
  }

  // Auto-refresh token periodically
  useEffect(() => {
    if (user) {
      const interval = setInterval(() => {
        refreshTokenIfNeeded().catch(error => {
          console.error('Periodic token refresh failed:', error)
          // Don't logout on periodic refresh failure, let the user continue
        })
      }, 4 * 60 * 1000) // Check every 4 minutes
      return () => clearInterval(interval)
    }
  }, [user, refreshTokenIfNeeded])

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      error,
      login, 
      register, 
      logout, 
      updateProfile, 
      changePassword,
      exportData,
      deleteAccount,
      refreshTokenIfNeeded 
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return context
}
