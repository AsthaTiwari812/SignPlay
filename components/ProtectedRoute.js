"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/utils/auth-context"
import { Loader2, Shield, AlertCircle } from "lucide-react"
import { tokenStorage, jwtUtils } from "@/utils/tokenStorage"
import LoginPage from "./LoginPage"

export default function ProtectedRoute({ 
  children, 
  fallback = null, 
  allowedRoles = null,
  requireAuth = true,
  showTokenExpiry = false 
}) {
  const { user, loading, refreshTokenIfNeeded } = useAuth()
  const [isValidating, setIsValidating] = useState(true)
  const [tokenStatus, setTokenStatus] = useState(null)

  useEffect(() => {
    const validateSession = async () => {
      if (!loading) {
        if (user && requireAuth) {
          const token = tokenStorage.getToken()
          
          if (!token) {
            setTokenStatus("missing")
            setIsValidating(false)
            return
          }

          if (jwtUtils.isExpired(token)) {
            setTokenStatus("expired")
            try {
              await refreshTokenIfNeeded()
              setTokenStatus("refreshed")
            } catch (error) {
              console.error("Token validation failed:", error)
              setTokenStatus("refresh_failed")
            }
          } else if (jwtUtils.expiresWithin(token, 5 * 60 * 1000)) {
            setTokenStatus("expiring_soon")
            try {
              await refreshTokenIfNeeded()
              setTokenStatus("refreshed")
            } catch (error) {
              console.error("Proactive token refresh failed:", error)
              setTokenStatus("valid")
            }
          } else {
            setTokenStatus("valid")
          }

          // Check user roles if specified
          if (allowedRoles && !allowedRoles.includes(user.role)) {
            setTokenStatus("unauthorized")
          }
        }
        setIsValidating(false)
      }
    }

    validateSession()
  }, [user, loading, refreshTokenIfNeeded, requireAuth, allowedRoles])

  // Show loading spinner while checking authentication
  if (loading || isValidating) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Validating session...</p>
          {showTokenExpiry && tokenStatus && (
            <p className="text-xs text-muted-foreground mt-2">
              Status: {tokenStatus.replace('_', ' ')}
            </p>
          )}
        </div>
      </div>
    )
  }

  // Show unauthorized message for role-based access
  if (tokenStatus === "unauthorized") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Shield className="h-12 w-12 mx-auto mb-4 text-yellow-500" />
          <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
          <p className="text-muted-foreground">You don't have permission to access this page.</p>
        </div>
      </div>
    )
  }

  // Show error message for failed token refresh
  if (tokenStatus === "refresh_failed") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 mx-auto mb-4 text-red-500" />
          <h2 className="text-xl font-semibold mb-2">Session Expired</h2>
          <p className="text-muted-foreground mb-4">Your session has expired. Please log in again.</p>
          {fallback || <LoginPage />}
        </div>
      </div>
    )
  }

  // Show login page if not authenticated and auth is required
  if (requireAuth && (!user || tokenStatus === "missing" || tokenStatus === "expired")) {
    return fallback || <LoginPage />
  }

  // Render protected content
  return (
    <>
      {showTokenExpiry && tokenStatus && (
        <div className="bg-blue-50 border-l-4 border-blue-400 p-2 text-xs">
          <p className="text-blue-700">Token Status: {tokenStatus.replace('_', ' ')}</p>
        </div>
      )}
      {children}
    </>
  )
}