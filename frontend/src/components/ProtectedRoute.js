"use client"

import { useEffect, useState } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { useAuth } from "../utils/auth-context"
import { Loader2 } from "lucide-react"

export default function ProtectedRoute({ children }) {
  const { user, loading, refreshTokenIfNeeded } = useAuth()
  const [isValidating, setIsValidating] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const validateSession = async () => {
      if (!loading) {
        if (user) {
          // Check if token needs refresh
          try {
            await refreshTokenIfNeeded()
          } catch (error) {
            console.error("Token validation failed:", error)
            // Redirect to login with return URL
            navigate("/login", { 
              state: { from: location.pathname },
              replace: true 
            })
            return
          }
        } else {
          // Redirect to login with return URL
          navigate("/login", { 
            state: { from: location.pathname },
            replace: true 
          })
          return
        }
        setIsValidating(false)
      }
    }

    validateSession()
  }, [user, loading, refreshTokenIfNeeded, navigate, location])

  // Show loading spinner while checking authentication
  if (loading || isValidating) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Render protected content if authenticated
  return user ? children : null
}