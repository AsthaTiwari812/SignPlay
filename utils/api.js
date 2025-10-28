import { tokenStorage, jwtUtils } from "./tokenStorage"

// Environment-specific API configuration
const getApiBaseUrl = () => {
  // Production environment
  if (process.env.NODE_ENV === 'production') {
    return process.env.NEXT_PUBLIC_API_URL || 'https://your-production-api.com'
  }
  
  // Development environment
  if (process.env.NODE_ENV === 'development') {
    return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
  }
  
  // Test environment
  if (process.env.NODE_ENV === 'test') {
    return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001'
  }
  
  // Fallback
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'
}

export const API_BASE_URL = getApiBaseUrl()

// API configuration constants
export const API_CONFIG = {
  timeout: 30000, // 30 seconds
  retryAttempts: 3,
  retryDelay: 1000, // 1 second base delay
  maxRetryDelay: 10000, // 10 seconds max delay
}

// Token refresh function
let refreshPromise = null

const refreshToken = async () => {
  // Prevent multiple simultaneous refresh attempts
  if (refreshPromise) {
    return refreshPromise
  }

  refreshPromise = (async () => {
    try {
      const refreshToken = tokenStorage.getRefreshToken()
      if (!refreshToken) {
        throw new Error("No refresh token available")
      }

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
      
      tokenStorage.setToken(newToken)
      if (newRefreshToken) {
        tokenStorage.setRefreshToken(newRefreshToken)
      }
      if (userData) {
        tokenStorage.setUser(userData)
      }

      return newToken
    } catch (error) {
      // Clear all tokens on refresh failure
      tokenStorage.clearAll()
      throw error
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

// Enhanced error handling class
export class APIError extends Error {
  constructor(message, status, code, details = {}) {
    super(message)
    this.name = 'APIError'
    this.status = status
    this.code = code
    this.details = details
  }
}

// Network timeout wrapper
const fetchWithTimeout = (url, options = {}) => {
  const { timeout = API_CONFIG.timeout } = options
  
  return Promise.race([
    fetch(url, options),
    new Promise((_, reject) =>
      setTimeout(() => reject(new APIError('Request timeout', 408, 'TIMEOUT')), timeout)
    )
  ])
}

// Enhanced fetch with comprehensive error handling
export async function fetchWithAuth(url, options = {}) {
  let token = tokenStorage.getToken()
  
  // Check if token needs refresh (expires within 2 minutes)
  if (token && jwtUtils.expiresWithin(token, 2 * 60 * 1000)) {
    try {
      token = await refreshToken()
    } catch (error) {
      console.error("Token refresh failed:", error)
      throw new APIError("Session expired. Please login again.", 401, 'TOKEN_EXPIRED')
    }
  }

  // If no token after refresh attempt, throw error
  if (!token) {
    throw new APIError("Session expired. Please login again.", 401, 'NO_TOKEN')
  }

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  }

  headers.Authorization = `Bearer ${token}`

  try {
    const response = await fetchWithTimeout(`${API_BASE_URL}${url}`, {
      ...options,
      headers,
      credentials: 'include'
    })

    if (response.status === 401) {
      // Try to refresh token once more
      try {
        const newToken = await refreshToken()
        headers.Authorization = `Bearer ${newToken}`
        
        // Retry the original request with new token
        const retryResponse = await fetchWithTimeout(`${API_BASE_URL}${url}`, {
          ...options,
          headers,
          credentials: 'include'
        })

        if (retryResponse.status === 401) {
          tokenStorage.clearAll()
          throw new APIError("Session expired. Please login again.", 401, 'TOKEN_REFRESH_FAILED')
        }

        if (!retryResponse.ok) {
          const errorData = await retryResponse.json().catch(() => ({}))
          throw new APIError(
            errorData.error || `API error: ${retryResponse.statusText}`,
            retryResponse.status,
            errorData.code || 'API_ERROR',
            errorData
          )
        }

        return retryResponse.json()
      } catch (refreshError) {
        tokenStorage.clearAll()
        if (refreshError instanceof APIError) {
          throw refreshError
        }
        throw new APIError("Session expired. Please login again.", 401, 'TOKEN_REFRESH_ERROR')
      }
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      
      // Handle specific HTTP status codes
      switch (response.status) {
        case 400:
          throw new APIError(errorData.error || 'Bad request', 400, 'BAD_REQUEST', errorData)
        case 403:
          throw new APIError(errorData.error || 'Access forbidden', 403, 'FORBIDDEN', errorData)
        case 404:
          throw new APIError(errorData.error || 'Resource not found', 404, 'NOT_FOUND', errorData)
        case 409:
          throw new APIError(errorData.error || 'Conflict', 409, 'CONFLICT', errorData)
        case 422:
          throw new APIError(errorData.error || 'Validation error', 422, 'VALIDATION_ERROR', errorData)
        case 429:
          throw new APIError(errorData.error || 'Too many requests', 429, 'RATE_LIMITED', errorData)
        case 500:
          throw new APIError(errorData.error || 'Internal server error', 500, 'SERVER_ERROR', errorData)
        case 502:
          throw new APIError('Bad gateway', 502, 'BAD_GATEWAY', errorData)
        case 503:
          throw new APIError('Service unavailable', 503, 'SERVICE_UNAVAILABLE', errorData)
        case 504:
          throw new APIError('Gateway timeout', 504, 'GATEWAY_TIMEOUT', errorData)
        default:
          throw new APIError(
            errorData.error || `API error: ${response.statusText}`,
            response.status,
            'UNKNOWN_ERROR',
            errorData
          )
      }
    }

    return response.json()
  } catch (error) {
    // Handle network and other errors
    if (error instanceof APIError) {
      throw error
    }
    
    if (error.name === 'TypeError' && error.message.includes("fetch")) {
      throw new APIError("Network error. Please check your connection.", 0, 'NETWORK_ERROR')
    }
    
    if (error.name === 'AbortError') {
      throw new APIError("Request was cancelled", 0, 'REQUEST_CANCELLED')
    }
    
    throw new APIError(error.message || 'Unknown error occurred', 0, 'UNKNOWN_ERROR')
  }
}

// Enhanced retry logic with exponential backoff
export async function fetchWithRetry(url, options = {}, maxRetries = API_CONFIG.retryAttempts) {
  let lastError
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fetchWithAuth(url, options)
    } catch (error) {
      lastError = error
      
      // Don't retry on certain error types
      if (error instanceof APIError) {
        // Don't retry authentication errors
        if (error.status === 401 || error.code === 'TOKEN_EXPIRED' || error.code === 'NO_TOKEN') {
          throw error
        }
        
        // Don't retry client errors (4xx except 408, 429)
        if (error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429) {
          throw error
        }
        
        // Don't retry validation errors
        if (error.code === 'VALIDATION_ERROR' || error.status === 422) {
          throw error
        }
      }
      
      // Don't retry network errors on the last attempt
      if (attempt === maxRetries) {
        throw lastError
      }
      
      // Calculate delay with exponential backoff and jitter
      const baseDelay = API_CONFIG.retryDelay * Math.pow(2, attempt)
      const jitter = Math.random() * 0.1 * baseDelay // Add up to 10% jitter
      const delay = Math.min(baseDelay + jitter, API_CONFIG.maxRetryDelay)
      
      console.warn(`API request failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${Math.round(delay)}ms:`, error.message)
      
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }
  
  throw lastError
}

// Request interceptor for adding common headers and logging
export const createRequestInterceptor = () => {
  return (url, options = {}) => {
    // Add common headers
    const headers = {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...options.headers
    }
    
    // Add request ID for tracking
    const requestId = Math.random().toString(36).substr(2, 9)
    headers['X-Request-ID'] = requestId
    
    // Log request in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Request ${requestId}] ${options.method || 'GET'} ${url}`)
    }
    
    return {
      ...options,
      headers
    }
  }
}

// Response interceptor for logging and error handling
export const createResponseInterceptor = () => {
  return (response, requestId) => {
    // Log response in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Response ${requestId}] ${response.status} ${response.statusText}`)
    }
    
    return response
  }
}
// Initialize interceptors
const requestInterceptor = createRequestInterceptor()
const responseInterceptor = createResponseInterceptor()

// Enhanced API endpoints with retry logic and error handling
export const authAPI = {
  register: (userData) => fetchWithRetry("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(userData),
  }),
  login: (credentials) => fetchWithRetry("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  }, 1), // Only retry once for login
  logout: () => fetchWithAuth("/api/auth/logout", { method: "POST" }),
  getProfile: () => fetchWithRetry("/api/auth/profile"),
  updateProfile: (profileData) => fetchWithRetry("/api/auth/profile", {
    method: "PUT",
    body: JSON.stringify(profileData),
  }),
  deleteAccount: () => fetchWithAuth("/api/auth/account", { method: "DELETE" }),
}

export const gestureAPI = {
  saveGesture: (gestureData) => fetchWithRetry("/api/gestures/save", {
    method: "POST",
    body: JSON.stringify(gestureData),
  }),
  getGestures: (params = {}) => {
    const queryString = new URLSearchParams(params).toString()
    const url = queryString ? `/api/gestures?${queryString}` : "/api/gestures"
    return fetchWithRetry(url)
  },
  deleteGesture: (id) => fetchWithAuth(`/api/gestures/${id}`, { method: "DELETE" }),
  getGesturesByLabel: (label) => fetchWithRetry(`/api/gestures?label=${encodeURIComponent(label)}`),
  getGestureStats: () => fetchWithRetry("/api/gestures/stats"),
}

export const gameAPI = {
  createSession: () => fetchWithRetry("/api/sessions/create", { method: "POST" }),
  updateSession: (sessionId, metrics) => fetchWithRetry(`/api/sessions/${sessionId}`, {
    method: "PUT",
    body: JSON.stringify(metrics),
  }),
  saveResult: (resultData) => fetchWithRetry("/api/results/save", {
    method: "POST",
    body: JSON.stringify(resultData),
  }),
}

export const progressAPI = {
  getProgress: (timeRange = '30') => fetchWithRetry(`/api/progress?timeRange=${timeRange}`),
}

// Enhanced statistics API endpoints with retry logic
export const statisticsAPI = {
  // Get comprehensive user statistics
  getStatistics: () => fetchWithRetry("/api/statistics"),
  
  // Get achievement and milestone data
  getAchievements: () => fetchWithRetry("/api/achievements"),
  
  // Get performance trends for charts
  getTrends: (days = 30) => fetchWithRetry(`/api/trends?days=${days}`),
  
  // Get user ranking and comparison
  getRanking: () => fetchWithRetry("/api/ranking"),
  
  // Get progress data (enhanced version)
  getProgress: (timeRange = '30') => fetchWithRetry(`/api/progress?timeRange=${timeRange}`),
}

// Health check (no auth required)
export const healthAPI = {
  check: () => fetchWithTimeout(`${API_BASE_URL}/api/health`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' }
  }),
}

// Legacy exports for backward compatibility
export const api = {
  get: (endpoint) => fetchWithAuth(endpoint),
  post: (endpoint, data) => fetchWithAuth(endpoint, {
    method: "POST",
    body: JSON.stringify(data),
  }),
  put: (endpoint, data) => fetchWithAuth(endpoint, {
    method: "PUT",
    body: JSON.stringify(data),
  }),
  delete: (endpoint) => fetchWithAuth(endpoint, { method: "DELETE" }),
}