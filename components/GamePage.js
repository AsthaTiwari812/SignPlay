"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/utils/auth-context"
import { ErrorHandler } from "@/utils/errorHandler"
import GestureRecognition from "./GestureRecognition"
import gameSessionManager from "@/utils/gameSessionManager"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CheckCircle, XCircle, Play, Pause, Square, Timer, Target, Zap, Trophy, Settings, Camera, Activity } from "lucide-react"
import "@/styles/GamePage.css"
import "@/styles/EnhancedGamePage.css"

export default function GamePage() {
  const [gameState, setGameState] = useState('idle') // idle, active, paused, completed
  const [currentChallenge, setCurrentChallenge] = useState(null)
  const [sessionProgress, setSessionProgress] = useState({ progress: 0, current: 0, total: 0 })
  const [sessionResults, setSessionResults] = useState([])
  const [message, setMessage] = useState("")
  const [showFeedback, setShowFeedback] = useState(false)
  const [lastResult, setLastResult] = useState(null)
  const [gameSettings, setGameSettings] = useState({
    challengeCount: 10,
    difficulty: 'medium',
    gestureTypes: ['basic'],
    timeLimit: 30000
  })
  
  const { user } = useAuth()

  useEffect(() => {
    // Set up event listeners for game session manager
    gameSessionManager.on('sessionCreated', handleSessionCreated)
    gameSessionManager.on('challengeStarted', handleChallengeStarted)
    gameSessionManager.on('challengeCompleted', handleChallengeCompleted)
    gameSessionManager.on('challengeTimeout', handleChallengeTimeout)
    gameSessionManager.on('sessionCompleted', handleSessionCompleted)
    gameSessionManager.on('stateChanged', handleStateChanged)

    // Keyboard shortcuts
    const handleKeyPress = (event) => {
      if (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT') return
      
      switch (event.key) {
        case ' ': // Spacebar
          event.preventDefault()
          if (gameState === 'active') {
            pauseGame()
          } else if (gameState === 'paused') {
            resumeGame()
          } else if (gameState === 'idle') {
            startGame()
          }
          break
        case 'Escape':
          if (gameState === 'active' || gameState === 'paused') {
            endGame()
          }
          break
      }
    }

    document.addEventListener('keydown', handleKeyPress)

    return () => {
      // Clean up event listeners
      gameSessionManager.off('sessionCreated', handleSessionCreated)
      gameSessionManager.off('challengeStarted', handleChallengeStarted)
      gameSessionManager.off('challengeCompleted', handleChallengeCompleted)
      gameSessionManager.off('challengeTimeout', handleChallengeTimeout)
      gameSessionManager.off('sessionCompleted', handleSessionCompleted)
      gameSessionManager.off('stateChanged', handleStateChanged)
      document.removeEventListener('keydown', handleKeyPress)
    }
  }, [gameState])

  const handleSessionCreated = (session) => {
    setMessage(`Game session created! Get ready for ${session.challengeCount} challenges.`)
    
    // Start the first challenge
    setTimeout(() => {
      const firstChallenge = gameSessionManager.startCurrentChallenge()
      if (firstChallenge) {
        setCurrentChallenge(firstChallenge)
      }
    }, 2000)
  }

  const handleChallengeStarted = (challenge) => {
    setCurrentChallenge(challenge)
    setShowFeedback(false)
    setMessage(`Challenge ${challenge.number}: ${challenge.prompt}`)
    updateProgress()
  }

  const handleChallengeCompleted = ({ challenge, result }) => {
    setLastResult(result)
    setShowFeedback(true)
    
    if (result.isCorrect) {
      setMessage(`Correct! "${challenge.gesture.name}" recognized with ${(result.confidence * 100).toFixed(1)}% confidence`)
    } else {
      setMessage(`Incorrect. Expected "${challenge.gesture.name}" but got "${result.recognizedGesture || 'no gesture'}"`)
    }

    // Move to next challenge after showing feedback
    setTimeout(() => {
      const nextChallenge = gameSessionManager.nextChallenge()
      if (nextChallenge) {
        gameSessionManager.startCurrentChallenge()
      }
    }, 3000)
  }

  const handleChallengeTimeout = ({ challenge, result }) => {
    setLastResult(result)
    setShowFeedback(true)
    setMessage(`Time's up! Expected "${challenge.gesture.name}"`)
    
    // Move to next challenge after showing feedback
    setTimeout(() => {
      const nextChallenge = gameSessionManager.nextChallenge()
      if (nextChallenge) {
        gameSessionManager.startCurrentChallenge()
      }
    }, 3000)
  }

  const handleSessionCompleted = (sessionSummary) => {
    setSessionResults(sessionSummary.results)
    setMessage(`Game completed! Final score: ${sessionSummary.metrics.dexterityScore.toFixed(1)}`)
  }

  const handleStateChanged = ({ state }) => {
    setGameState(state)
    updateProgress()
  }

  const updateProgress = () => {
    const progress = gameSessionManager.getProgress()
    setSessionProgress(progress)
  }

  const startGame = async () => {
    try {
      setMessage("Starting new game session...")
      await gameSessionManager.createSession(gameSettings)
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'startGame')
      console.error("Failed to start game:", error)
      setMessage(`Error starting game: ${handled.message}`)
    }
  }

  const pauseGame = () => {
    gameSessionManager.pauseSession()
    setMessage("Game paused")
  }

  const resumeGame = () => {
    gameSessionManager.resumeSession()
    setMessage("Game resumed")
  }

  const endGame = async () => {
    try {
      await gameSessionManager.endSession()
      setMessage("Game ended")
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'endGame')
      console.error("Failed to end game:", error)
      setMessage(`Error ending game: ${handled.message}`)
    }
  }

  const handleGestureRecognized = (gestureResult) => {
    // Only process gestures during active gameplay
    if (gameState === 'active' && currentChallenge && !showFeedback) {
      gameSessionManager.processGestureResponse(gestureResult)
    }
  }

  const updateGameSettings = (newSettings) => {
    setGameSettings({ ...gameSettings, ...newSettings })
  }

  const getProgressiveChallenge = () => {
    if (!currentChallenge) return null
    
    // Add progressive difficulty scaling based on current progress
    const progressPercent = sessionProgress.progress
    let difficultyMultiplier = 1
    
    if (progressPercent > 75) {
      difficultyMultiplier = 1.2 // Increase difficulty in final quarter
    } else if (progressPercent > 50) {
      difficultyMultiplier = 1.1 // Slight increase in second half
    }
    
    return {
      ...currentChallenge,
      difficultyMultiplier
    }
  }

  const getRemainingTime = () => {
    if (!currentChallenge || !currentChallenge.startTime) return 0
    const elapsed = Date.now() - currentChallenge.startTime
    const remaining = Math.max(0, currentChallenge.timeLimit - elapsed)
    return Math.ceil(remaining / 1000)
  }

  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'easy': return 'text-green-600'
      case 'medium': return 'text-yellow-600'
      case 'hard': return 'text-red-600'
      default: return 'text-gray-600'
    }
  }

  const getDifficultyBadgeVariant = (difficulty) => {
    switch (difficulty) {
      case 'easy': return 'default'
      case 'medium': return 'secondary'
      case 'hard': return 'destructive'
      default: return 'outline'
    }
  }

  const getTimerUrgency = () => {
    const remaining = getRemainingTime()
    if (remaining <= 5) return 'timer-urgent'
    return ''
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          SignPlay Interactive Game
        </h1>
        <p className="text-muted-foreground text-lg">
          Practice sign language gestures with real-time AI recognition
        </p>
      </div>

      {gameState === 'idle' && (
        <div className="space-y-6">
          {/* How to Play Card */}
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                How to Play
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  <span>Perform the requested sign language gestures</span>
                </div>
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  <span>Use your camera for real-time gesture recognition</span>
                </div>
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  <span>Complete challenges within the time limit</span>
                </div>
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  <span>Improve your accuracy, speed, and steadiness</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Game Settings Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Game Settings
              </CardTitle>
              <CardDescription>
                Customize your game experience
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="challenges">Number of Challenges</Label>
                  <Select 
                    value={gameSettings.challengeCount.toString()} 
                    onValueChange={(value) => updateGameSettings({ challengeCount: parseInt(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 Challenges</SelectItem>
                      <SelectItem value="10">10 Challenges</SelectItem>
                      <SelectItem value="15">15 Challenges</SelectItem>
                      <SelectItem value="20">20 Challenges</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="difficulty">Difficulty Level</Label>
                  <Select 
                    value={gameSettings.difficulty} 
                    onValueChange={(value) => updateGameSettings({ difficulty: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="easy">Easy (45s per challenge)</SelectItem>
                      <SelectItem value="medium">Medium (30s per challenge)</SelectItem>
                      <SelectItem value="hard">Hard (20s per challenge)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="gestures">Gesture Types</Label>
                  <Select 
                    value={gameSettings.gestureTypes[0]} 
                    onValueChange={(value) => updateGameSettings({ gestureTypes: [value] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basic">Basic Gestures</SelectItem>
                      <SelectItem value="intermediate">Intermediate Gestures</SelectItem>
                      <SelectItem value="advanced">Advanced ASL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-4">
                <div className="flex justify-center">
                  <Button 
                    onClick={startGame} 
                    size="lg" 
                    className="px-8 py-3 text-lg"
                  >
                    <Play className="mr-2 h-5 w-5" />
                    Start Game
                  </Button>
                </div>
                
                <div className="text-center text-sm text-muted-foreground">
                  <p>Keyboard shortcuts: <kbd className="px-2 py-1 bg-muted rounded text-xs">Space</kbd> to start/pause, <kbd className="px-2 py-1 bg-muted rounded text-xs">Esc</kbd> to end game</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {gameState === 'active' && (
        <div className="space-y-6">
          {/* Progress and Challenge Info */}
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">
                      Challenge {sessionProgress.current + 1} of {sessionProgress.total}
                    </span>
                    <span className="text-muted-foreground">
                      {Math.round(sessionProgress.progress)}% Complete
                    </span>
                  </div>
                  <Progress value={sessionProgress.progress} className="h-3 progress-active" />
                </div>
                
                {/* Current Challenge */}
                {currentChallenge && (
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <h3 className="text-2xl font-bold">{currentChallenge.prompt}</h3>
                      <p className="text-muted-foreground">{currentChallenge.description}</p>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <Badge 
                        variant={getRemainingTime() <= 10 ? "destructive" : "outline"} 
                        className={`text-lg px-3 py-1 ${getTimerUrgency()}`}
                      >
                        <Timer className="mr-1 h-4 w-4" />
                        {getRemainingTime()}s
                      </Badge>
                      <Badge variant={getDifficultyBadgeVariant(gameSettings.difficulty)}>
                        <Activity className="mr-1 h-3 w-3" />
                        {gameSettings.difficulty.charAt(0).toUpperCase() + gameSettings.difficulty.slice(1)}
                      </Badge>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Feedback Overlay */}
          {showFeedback && lastResult && (
            <Card className={`border-2 ${lastResult.isCorrect ? 'border-green-500 bg-green-50 dark:bg-green-950' : 'border-red-500 bg-red-50 dark:bg-red-950'}`}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-center space-x-4">
                  <div className="flex items-center gap-2">
                    {lastResult.isCorrect ? (
                      <CheckCircle className="h-8 w-8 text-green-500" />
                    ) : (
                      <XCircle className="h-8 w-8 text-red-500" />
                    )}
                    <span className="text-2xl font-bold">
                      {lastResult.isCorrect ? 'Correct!' : 'Try Again'}
                    </span>
                  </div>
                  
                  <Separator orientation="vertical" className="h-8" />
                  
                  <div className="flex gap-4 text-sm">
                    <Badge variant="secondary">
                      <Zap className="mr-1 h-3 w-3" />
                      {(lastResult.responseTime / 1000).toFixed(1)}s
                    </Badge>
                    {lastResult.confidence && (
                      <Badge variant="secondary">
                        <Target className="mr-1 h-3 w-3" />
                        {(lastResult.confidence * 100).toFixed(1)}%
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Gesture Recognition */}
          <Card className="game-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Camera className="h-5 w-5" />
                Camera Feed
              </CardTitle>
              <CardDescription>
                Position yourself in front of the camera and perform the requested gesture
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative touch-friendly-camera">
                <GestureRecognition 
                  onGestureRecognized={handleGestureRecognized}
                  showVisualization={true}
                />
                {!showFeedback && currentChallenge && (
                  <div className="absolute top-4 right-4 z-10">
                    <Badge variant="outline" className="bg-background/80 backdrop-blur-sm text-xs sm:text-sm">
                      Waiting for gesture...
                    </Badge>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Game Controls */}
          <div className="flex justify-center gap-4">
            <Button 
              variant="outline" 
              onClick={pauseGame}
              aria-label="Pause current game session"
            >
              <Pause className="mr-2 h-4 w-4" />
              Pause Game
            </Button>
            <Button 
              variant="destructive" 
              onClick={endGame}
              aria-label="End current game session"
            >
              <Square className="mr-2 h-4 w-4" />
              End Game
            </Button>
          </div>
        </div>
      )}

      {gameState === 'paused' && (
        <Card className="border-l-4 border-l-yellow-500">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl text-yellow-600 dark:text-yellow-400">
              Game Paused
            </CardTitle>
            <CardDescription>
              Challenge {sessionProgress.current + 1} of {sessionProgress.total}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex justify-center gap-4">
              <Button onClick={resumeGame}>
                <Play className="mr-2 h-4 w-4" />
                Resume Game
              </Button>
              <Button variant="destructive" onClick={endGame}>
                <Square className="mr-2 h-4 w-4" />
                End Game
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {gameState === 'completed' && (
        <div className="space-y-6">
          <Card className="border-l-4 border-l-green-500">
            <CardHeader className="text-center">
              <CardTitle className="text-3xl text-green-600 dark:text-green-400 flex items-center justify-center gap-2">
                <Trophy className="h-8 w-8" />
                Game Completed!
              </CardTitle>
              <CardDescription>
                Congratulations on completing your session
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sessionResults.length > 0 && (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-blue-600">
                          {sessionResults.length}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Challenges Completed
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-green-600">
                          {sessionResults.filter(r => r.isCorrect).length}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Correct Answers
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-purple-600">
                          {((sessionResults.filter(r => r.isCorrect).length / sessionResults.length) * 100).toFixed(1)}%
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Accuracy
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-orange-600">
                          {(sessionResults.reduce((sum, r) => sum + r.responseTime, 0) / sessionResults.length / 1000).toFixed(1)}s
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Avg Response Time
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
              
              <Separator className="my-6" />
              
              <div className="flex justify-center gap-4">
                <Button 
                  onClick={() => {
                    gameSessionManager.reset()
                    setGameState('idle')
                    setCurrentSession(null)
                    setCurrentChallenge(null)
                    setSessionResults([])
                    setMessage("")
                  }}
                  size="lg"
                >
                  <Play className="mr-2 h-4 w-4" />
                  Play Again
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setMessage("Check your progress page to see detailed analytics")
                  }}
                  size="lg"
                >
                  <Trophy className="mr-2 h-4 w-4" />
                  View Progress
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {message && (
        <Alert className="mt-6">
          <AlertDescription>
            {message}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
