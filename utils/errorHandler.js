import { APIError } from './api.js'

// Error handler utility for consistent error handling across the app
export class ErrorHandler {
  static handle(error, context = '') {
    console.error(`[${context}] Error:`, error)
    
    if (error instanceof APIError) {
      return this.handleAPIError(error)
    }
    
    // Handle other error types
    if (error.name === 'NetworkError' || error.message.includes('fetch')) {
      return {
        message: 'Network connection failed. Please check your internet connection.',
        type: 'network',
        retry: true
      }
    }
    
    if (error.name === 'ValidationError') {
      return {
        message: error.message || 'Please check your input and try again.',
        type: 'validation',
        retry: false
      }
    }
    
    // Default error handling
    return {
      message: error.message || 'An unexpected error occurred. Please try again.',
      type: 'unknown',
      retry: true
    }
  }
  
  static handleAPIError(error) {
    const { status, code, message, details } = error
    
    switch (code) {
      case 'TOKEN_EXPIRED':
      case 'NO_TOKEN':
      case 'TOKEN_REFRESH_FAILED':
        return {
          message: 'Your session has expired. Please log in again.',
          type: 'auth',
          retry: false,
          action: 'redirect_login'
        }
      
      case 'VALIDATION_ERROR':
        return {
          message: details?.details?.join(', ') || message || 'Please check your input.',
          type: 'validation',
          retry: false,
          details: details?.details
        }
      
      case 'DUPLICATE_ERROR':
        return {
          message: message || 'This information already exists.',
          type: 'conflict',
          retry: false,
          field: details?.field
        }
      
      case 'RATE_LIMITED':
        return {
          message: 'Too many requests. Please wait a moment and try again.',
          type: 'rate_limit',
          retry: true,
          retryAfter: details?.retryAfter || 60
        }
      
      case 'NETWORK_ERROR':
        return {
          message: 'Network connection failed. Please check your internet connection.',
          type: 'network',
          retry: true
        }
      
      case 'TIMEOUT':
        return {
          message: 'Request timed out. Please try again.',
          type: 'timeout',
          retry: true
        }
      
      case 'SERVER_ERROR':
        return {
          message: 'Server error occurred. Please try again later.',
          type: 'server',
          retry: true
        }
      
      case 'SERVICE_UNAVAILABLE':
        return {
          message: 'Service is temporarily unavailable. Please try again later.',
          type: 'service',
          retry: true
        }
      
      case 'FORBIDDEN':
        return {
          message: 'You do not have permission to perform this action.',
          type: 'permission',
          retry: false
        }
      
      case 'NOT_FOUND':
        return {
          message: 'The requested resource was not found.',
          type: 'not_found',
          retry: false
        }
      
      default:
        // Handle by status code if no specific code
        switch (status) {
          case 400:
            return {
              message: message || 'Invalid request. Please check your input.',
              type: 'client',
              retry: false
            }
          
          case 401:
            return {
              message: 'Authentication required. Please log in.',
              type: 'auth',
              retry: false,
              action: 'redirect_login'
            }
          
          case 403:
            return {
              message: 'Access denied. You do not have permission.',
              type: 'permission',
              retry: false
            }
          
          case 404:
            return {
              message: 'Resource not found.',
              type: 'not_found',
              retry: false
            }
          
          case 429:
            return {
              message: 'Too many requests. Please wait and try again.',
              type: 'rate_limit',
              retry: true
            }
          
          case 500:
          case 502:
          case 503:
          case 504:
            return {
              message: 'Server error. Please try again later.',
              type: 'server',
              retry: true
            }
          
          default:
            return {
              message: message || 'An error occurred. Please try again.',
              type: 'unknown',
              retry: true
            }
        }
    }
  }
  
  // Get user-friendly error message for display
  static getUserMessage(error) {
    const handled = this.handle(error)
    return handled.message
  }
  
  // Check if error should trigger a retry
  static shouldRetry(error) {
    const handled = this.handle(error)
    return handled.retry
  }
  
  // Get suggested action for error
  static getAction(error) {
    const handled = this.handle(error)
    return handled.action
  }
  
  // Format error for logging
  static formatForLogging(error, context = '') {
    return {
      timestamp: new Date().toISOString(),
      context,
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
        ...(error instanceof APIError && {
          status: error.status,
          code: error.code,
          details: error.details
        })
      }
    }
  }
}

// Toast notification helper for errors
export const showErrorToast = (error, toast, context = '') => {
  const handled = ErrorHandler.handle(error, context)
  
  // You can integrate with your toast library here
  // For now, we'll use console.error as fallback
  if (typeof toast === 'function') {
    toast({
      title: 'Error',
      description: handled.message,
      variant: 'destructive',
      duration: handled.type === 'network' ? 5000 : 3000
    })
  } else {
    console.error(`[Toast] ${handled.message}`)
  }
  
  return handled
}

// React hook for error handling (if using React)
export const useErrorHandler = () => {
  const handleError = (error, context = '') => {
    const handled = ErrorHandler.handle(error, context)
    
    // Handle specific actions
    if (handled.action === 'redirect_login') {
      // Redirect to login page
      if (typeof window !== 'undefined') {
        window.location.href = '/login'
      }
    }
    
    return handled
  }
  
  return { handleError }
}

export default ErrorHandler