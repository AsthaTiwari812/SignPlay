"use client"

import { useState, useEffect } from "react"
import { AuthProvider, useAuth } from "@/utils/auth-context"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toaster"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import LoginPage from "@/components/LoginPage"
import DashboardPage from "@/components/DashboardPage"
import GestureCaptureModule from "@/components/GestureCaptureModule"
import GamePage from "@/components/GamePage"
import ProgressPage from "@/components/ProgressPage"
import SettingsPage from "@/components/SettingsPage"
import { 
  Home, 
  Camera, 
  Gamepad2, 
  BarChart3, 
  Settings, 
  Menu,
  LogOut,
  User,
  Loader2
} from "lucide-react"

function AppContent() {
  const { user, loading, logout } = useAuth()
  const [currentPage, setCurrentPage] = useState("dashboard")
  const [isMobile, setIsMobile] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Keyboard navigation support
  useEffect(() => {
    const handleKeyDown = (event) => {
      // Skip if user is typing in an input field
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA' || event.target.contentEditable === 'true') {
        return
      }

      // Alt + number keys for quick navigation
      if (event.altKey && !event.ctrlKey && !event.shiftKey) {
        const keyNumber = parseInt(event.key)
        if (keyNumber >= 1 && keyNumber <= navigationItems.length) {
          event.preventDefault()
          const targetPage = navigationItems[keyNumber - 1]
          handlePageChange(targetPage.id)
          
          // Announce page change to screen readers
          const announcement = `Navigated to ${targetPage.label} page`
          const announcer = document.createElement('div')
          announcer.setAttribute('aria-live', 'polite')
          announcer.setAttribute('aria-atomic', 'true')
          announcer.className = 'sr-only'
          announcer.textContent = announcement
          document.body.appendChild(announcer)
          setTimeout(() => document.body.removeChild(announcer), 1000)
        }
      }

      // Escape key to close mobile menu
      if (event.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mobileMenuOpen, navigationItems])

  const navigationItems = [
    { id: "dashboard", label: "Dashboard", icon: Home },
    { id: "capture", label: "Capture Gestures", icon: Camera },
    { id: "game", label: "Play Game", icon: Gamepad2 },
    { id: "progress", label: "Progress", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings },
  ]

  const handlePageChange = (pageId) => {
    setCurrentPage(pageId)
    setMobileMenuOpen(false)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading SignPlay...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <LoginPage onLoginSuccess={() => setCurrentPage("dashboard")} />
  }

  const NavigationContent = () => (
    <div className="flex flex-col h-full" role="navigation" aria-label="Main navigation">
      <div className="p-6">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          SignPlay
        </h1>
        <p className="text-sm text-muted-foreground mt-1">AI-Powered Gesture Learning</p>
      </div>
      
      <Separator />
      
      <nav className="flex-1 p-4" role="navigation" aria-label="Page navigation">
        <div className="space-y-2" role="list">
          {navigationItems.map((item) => {
            const Icon = item.icon
            const isActive = currentPage === item.id
            
            return (
              <Button
                key={item.id}
                variant={isActive ? "default" : "ghost"}
                className={`w-full justify-start ${isActive ? 'bg-primary text-primary-foreground' : ''}`}
                onClick={() => handlePageChange(item.id)}
                aria-current={isActive ? "page" : undefined}
                aria-label={`Navigate to ${item.label} page`}
                role="listitem"
              >
                <Icon className="mr-3 h-4 w-4" aria-hidden="true" />
                {item.label}
              </Button>
            )
          })}
        </div>
      </nav>
      
      <Separator />
      
      <div className="p-4 space-y-4" role="region" aria-label="User account information">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center" aria-hidden="true">
            <User className="h-4 w-4 text-primary-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" aria-label={`Logged in as ${user.username}`}>
              {user.username}
            </p>
            <p className="text-xs text-muted-foreground truncate" aria-label={`Email: ${user.email}`}>
              {user.email}
            </p>
          </div>
        </div>
        
        <Button
          variant="outline"
          size="sm"
          onClick={logout}
          className="w-full"
          aria-label="Sign out of your account"
        >
          <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
          Sign Out
        </Button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background">
      {/* Skip to main content link for accessibility */}
      <a 
        href="#main-content" 
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium"
        onFocus={(e) => e.target.classList.remove('sr-only')}
        onBlur={(e) => e.target.classList.add('sr-only')}
      >
        Skip to main content
      </a>

      {/* Desktop Navigation */}
      {!isMobile && (
        <aside className="fixed inset-y-0 left-0 w-64 bg-card border-r border-border" role="complementary" aria-label="Main navigation sidebar">
          <NavigationContent />
        </aside>
      )}

      {/* Mobile Navigation */}
      {isMobile && (
        <header className="sticky top-0 z-50 bg-background border-b border-border" role="banner">
          <div className="flex items-center justify-between p-4">
            <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              SignPlay
            </h1>
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm"
                  aria-label="Open navigation menu"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="mobile-navigation"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent 
                side="left" 
                className="w-64 p-0"
                id="mobile-navigation"
                aria-label="Mobile navigation menu"
              >
                <NavigationContent />
              </SheetContent>
            </Sheet>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main 
        className={`${!isMobile ? 'ml-64' : ''} min-h-screen`}
        role="main"
        aria-label="Main content area"
        id="main-content"
      >
        <div className="w-full">
          {currentPage === "dashboard" && (
            <div role="region" aria-label="Dashboard page">
              <DashboardPage />
            </div>
          )}
          {currentPage === "capture" && (
            <div role="region" aria-label="Gesture capture page">
              <GestureCaptureModule />
            </div>
          )}
          {currentPage === "game" && (
            <div role="region" aria-label="Game page">
              <GamePage />
            </div>
          )}
          {currentPage === "progress" && (
            <div role="region" aria-label="Progress tracking page">
              <ProgressPage />
            </div>
          )}
          {currentPage === "settings" && (
            <div role="region" aria-label="Settings page">
              <SettingsPage />
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <AuthProvider>
        <AppContent />
        <Toaster />
      </AuthProvider>
    </ThemeProvider>
  )
}
