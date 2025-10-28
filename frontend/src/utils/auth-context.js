"use client"

import { createContext, useContext, useState, useEffect } from "react"
import api from "./api"

const AuthContext = createContext()

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Check token expiration
  const isTokenExpired = (token) => {
    if (!token) return true
    try {
      const payload = JSON.parse(atob(token.split('.')[1]))
      return payload.exp * 1000 < Date.now()
    } catch {
      return true
    }
  }

  // Refresh token before expiration
  const refreshTokenIfNeeded = async () => {
    const currentToken = token || localStorage.getItem("token")
    const refreshToken = localStorage.getItem("refreshToken")
    
    if (!currentToken || isTokenExpired(currentToken)) {
      if (refreshToken) {
        try {
          return await refreshAccessToken()
        } catch (error) {
          logout()
          return false
        }
      } else {
        logout()
        return false
      }
    }
    
    // Check if token expires in next 5 minutes
    try {
      const payload = JSON.parse(atob(currentToken.split('.')[1]))
      const expiresIn = payload.exp * 1000 - Date.now()
      
      if (expiresIn < 5 * 60 * 1000) { // 5 minutes
        if (refreshToken) {
          return await refreshAccessToken()
        } else {
          await validateToken(currentToken)
        }
      }
      return true
    } catch {
      logout()
      return false
    }
  }

  // Refresh access token using refresh token
  const refreshAccessToken = async () => {
    try {
      const refreshToken = localStorage.getItem("refreshToken")
      if (!refreshToken) {
        throw new Error("No refresh token available")
      }

      const response = await api.post("/auth/refresh", { refreshToken })
      const { token: newToken, refreshToken: newRefreshToken, user: userData } = response.data
      
      setToken(newToken)
      localStorage.setItem("token", newToken)
      
      if (newRefreshToken) {
        localStorage.setItem("refreshToken", newRefreshToken)
      }
      
      if (userData) {
        localStorage.setItem("user", JSON.stringify(userData))
        setUser(userData)
      }

      return true
    } catch (error) {
      console.error("Token refresh failed:", error)
      logout()
      throw error
    }
  }

  // Validate token with backend
  const validateToken = async (tokenToValidate) => {
    try {
      const response = await api.get("/auth/profile", {
        headers: { Authorization: `Bearer ${tokenToValidate}` }
      })
      return response.data
    } catch (error) {
      logout()
      throw error
    }
  }

  // Setup axios interceptors for automatic token handling
  useEffect(() => {
    // Request interceptor to add token
    const requestInterceptor = api.interceptors.request.use(
      (config) => {
        const currentToken = token || localStorage.getItem("token")
        if (currentToken && !isTokenExpired(currentToken)) {
          config.headers.Authorization = `Bearer ${currentToken}`
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    // Response interceptor to handle token expiration
    const responseInterceptor = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          logout()
          setError("Session expired. Please login again.")
        }
        return Promise.reject(error)
      }
    )

    return () => {
      api.interceptors.request.eject(requestInterceptor)
      api.interceptors.response.eject(responseInterceptor)
    }
  }, [token])

  useEffect(() => {
    const initAuth = async () => {
      const storedUser = localStorage.getItem("user")
      const storedToken = localStorage.getItem("token")

      if (storedUser && storedToken && !isTokenExpired(storedToken)) {
        try {
          // Validate token with backend
          const validatedUser = await validateToken(storedToken)
          setUser(validatedUser)
          setToken(storedToken)
        } catch (error) {
          console.error('Token validation failed:', error)
          logout()
        }
      }
      setLoading(false)
    }

    initAuth()
  }, [])

  const register = async (username, email, password) => {
    try {
      setError(null)
      setLoading(true)

      const response = await api.post("/auth/register", { username, email, password })
      const { token: newToken, refreshToken, ...userData } = response.data

      setUser(userData)
      setToken(newToken)
      localStorage.setItem("user", JSON.stringify(userData))
      localStorage.setItem("token", newToken)
      if (refreshToken) {
        localStorage.setItem("refreshToken", refreshToken)
      }

      return userData
    } catch (error) {
      const errorMessage = error.response?.data?.error || "Registration failed"
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const login = async (email, password) => {
    try {
      setError(null)
      setLoading(true)

      const response = await api.post("/auth/login", { email, password })
      const { token: newToken, refreshToken, ...userData } = response.data

      setUser(userData)
      setToken(newToken)
      localStorage.setItem("user", JSON.stringify(userData))
      localStorage.setItem("token", newToken)
      if (refreshToken) {
        localStorage.setItem("refreshToken", refreshToken)
      }

      return userData
    } catch (error) {
      const errorMessage = error.response?.data?.error || "Login failed"
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      // Call logout endpoint to clear refresh token cookie
      await api.post("/auth/logout")
    } catch (error) {
      console.error("Logout error:", error)
    } finally {
      setUser(null)
      setToken(null)
      setError(null)
      localStorage.removeItem("user")
      localStorage.removeItem("token")
      localStorage.removeItem("refreshToken")
    }
  }

  const updateProfile = async (username, email) => {
    try {
      setError(null)
      
      if (!token || isTokenExpired(token)) {
        throw new Error("Session expired. Please login again.")
      }

      await api.put("/auth/profile", { username, email })
      
      // Fetch updated user data
      const updatedUser = await validateToken(token)
      localStorage.setItem("user", JSON.stringify(updatedUser))
      setUser(updatedUser)
    } catch (error) {
      const errorMessage = error.response?.data?.error || error.message || "Update failed"
      setError(errorMessage)
      throw new Error(errorMessage)
    }
  }

  const deleteAccount = async () => {
    try {
      setError(null)
      
      if (!token || isTokenExpired(token)) {
        throw new Error("Session expired. Please login again.")
      }

      await api.delete("/auth/account")
      logout()
    } catch (error) {
      const errorMessage = error.response?.data?.error || "Failed to delete account"
      setError(errorMessage)
      throw new Error(errorMessage)
    }
  }

  // Auto-refresh token periodically
  useEffect(() => {
    if (user && token) {
      const interval = setInterval(refreshTokenIfNeeded, 4 * 60 * 1000) // Check every 4 minutes
      return () => clearInterval(interval)
    }
  }, [user, token])

  return (
    <AuthContext.Provider value={{ 
      user, 
      token, 
      loading, 
      error,
      register, 
      login, 
      logout, 
      updateProfile,
      deleteAccount,
      refreshTokenIfNeeded 
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return context
}
