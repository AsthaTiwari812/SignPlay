"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/utils/auth-context"
import { useRouter } from "next/navigation"
import { tokenStorage, jwtUtils } from "@/utils/tokenStorage"

export default function withAuth(WrappedComponent, options = {}) {
  const { 
    redirectTo = "/login", 
    requireAuth = true,
    allowedRoles = null,
    checkTokenExpiry = true 
  } = options

  return function AuthenticatedComponent(props) {
    const { user, loading, refreshTokenIfNeeded } = useAuth()
    const router = useRouter()
    const [isValidating, setIsValidating] = useState(true)

    useEffect(() => {
      const checkAuth = async () => {
        if (!loading) {
          if (requireAuth && !user) {
            router.push(redirectTo)
            return
          }

          if (user && checkTokenExpiry) {
            const token = tokenStorage.getToken()
            
            // Check if token is expired or expires soon
            if (!token || jwtUtils.isExpired(token) || jwtUtils.expiresWithin(token, 60 * 1000)) {
              try {
                await refreshTokenIfNeeded()
              } catch (error) {
                console.error("Token validation failed:", error)
                router.push(redirectTo)
                return
              }
            }

            // Check user roles if specified
            if (allowedRoles && !allowedRoles.includes(user.role)) {
              router.push("/unauthorized")
              return
            }
          }
          
          setIsValidating(false)
        }
      }

      checkAuth()
    }, [user, loading, router, refreshTokenIfNeeded, requireAuth, allowedRoles, checkTokenExpiry, redirectTo])

    // Show loading while checking authentication
    if (loading || isValidating) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-muted-foreground">Authenticating...</p>
          </div>
        </div>
      )
    }

    // Don't render if authentication is required but user is not authenticated
    if (requireAuth && !user) {
      return null
    }

    // Don't render if user doesn't have required role
    if (allowedRoles && user && !allowedRoles.includes(user.role)) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
            <p className="text-muted-foreground">You don't have permission to access this page.</p>
          </div>
        </div>
      )
    }

    return <WrappedComponent {...props} />
  }
}