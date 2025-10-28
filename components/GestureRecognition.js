"use client"

import { useRef, useEffect, useState } from "react"
import { useAuth } from "@/utils/auth-context"
import { API_BASE_URL } from "@/utils/api"
import MediaPipeHandsManager from "@/utils/mediapipe"
import gestureClassifier from "@/utils/gestureClassification"
import { extractGestureFeatures, getGestureLabels } from "@/utils/gestureCapture"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import { 
  Play, 
  Square, 
  Brain, 
  Hand, 
  Activity, 
  Loader2,
  Target,
  Zap,
  Clock,
  CheckCircle,
  AlertCircle
} from "lucide-react"

export default function GestureRecognition({ onGestureRecognized = null, showVisualization = true }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const mediaPipeRef = useRef(null)
  
  const [isActive, setIsActive] = useState(false)
  const [isInitializing, setIsInitializing] = useState(false)
  const [currentPrediction, setCurrentPrediction] = useState(null)
  const [predictionHistory, setPredictionHistory] = useState([])
  const [modelInfo, setModelInfo] = useState(null)
  const [message, setMessage] = useState("")
  const [handsDetected, setHandsDetected] = useState([])
  
  const { user } = useAuth()

  useEffect(() => {
    initializeSystem()
    
    return () => {
      cleanup()
    }
  }, [])

  const initializeSystem = async () => {
    setIsInitializing(true)
    setMessage("Initializing gesture recognition system...")

    try {
      // Initialize TensorFlow.js gesture classifier
      await gestureClassifier.initialize()
      setModelInfo(gestureClassifier.getModelInfo())
      
      // Initialize MediaPipe if elements are ready
      if (videoRef.current && canvasRef.current) {
        await initializeMediaPipe()
      }
      
      setMessage("Gesture recognition system ready")
    } catch (error) {
      console.error("System initialization error:", error)
      setMessage(`Initialization failed: ${error.message}`)
    } finally {
      setIsInitializing(false)
    }
  }

  const initializeMediaPipe = async () => {
    try {
      mediaPipeRef.current = new MediaPipeHandsManager()
      
      await mediaPipeRef.current.initialize(
        videoRef.current,
        canvasRef.current,
        handleHandDetectionResults
      )
      
      console.log("MediaPipe initialized for gesture recognition")
    } catch (error) {
      console.error("MediaPipe initialization error:", error)
      throw error
    }
  }

  const handleHandDetectionResults = async (results) => {
    setHandsDetected(results.hands)
    
    // Perform gesture recognition if hands are detected
    if (results.hands.length > 0 && gestureClassifier.isLoaded) {
      try {
        // Use the first hand for recognition (can be extended for multi-hand)
        const hand = results.hands[0]
        
        if (hand.landmarks && hand.landmarks.raw) {
          // Extract features for classification
          const features = extractGestureFeatures(hand.landmarks.normalized)
          
          if (features && features.coordinates) {
            // Predict gesture
            const prediction = await gestureClassifier.predictFromHandData({ features })
            
            if (prediction && prediction.topPrediction) {
              setCurrentPrediction(prediction)
              
              // Add to prediction history
              setPredictionHistory(prev => {
                const newHistory = [...prev, prediction].slice(-10) // Keep last 10 predictions
                return newHistory
              })
              
              // Call callback if provided
              if (onGestureRecognized && prediction.topPrediction.confidence > 0.7) {
                onGestureRecognized(prediction)
              }
              
              // Update message with prediction and announce to screen readers
              const topPred = prediction.topPrediction
              if (topPred.confidence > 0.5) {
                const gestureInfo = getGestureLabels().find(g => g.value === topPred.label)
                const gestureName = gestureInfo ? gestureInfo.label : topPred.label
                const message = `Recognized: ${gestureName} (${(topPred.confidence * 100).toFixed(1)}%)`
                setMessage(message)
                
                // Announce gesture recognition to screen readers
                announceToScreenReader(`Gesture recognized: ${gestureName} with ${(topPred.confidence * 100).toFixed(0)} percent confidence`)
              } else {
                setMessage("Gesture not recognized clearly")
                announceToScreenReader("Gesture not recognized clearly")
              }
            }
          }
        }
      } catch (error) {
        console.error("Gesture recognition error:", error)
      }
    } else if (results.hands.length === 0) {
      setCurrentPrediction(null)
      if (isActive) {
        setMessage("No hands detected - show your hands to recognize gestures")
      }
    }
  }

  // Helper function to announce messages to screen readers
  const announceToScreenReader = (message) => {
    const announcer = document.createElement('div')
    announcer.setAttribute('aria-live', 'polite')
    announcer.setAttribute('aria-atomic', 'true')
    announcer.className = 'sr-only'
    announcer.textContent = message
    document.body.appendChild(announcer)
    setTimeout(() => {
      if (document.body.contains(announcer)) {
        document.body.removeChild(announcer)
      }
    }, 1000)
  }

  const startRecognition = async () => {
    if (!mediaPipeRef.current || !gestureClassifier.isLoaded) {
      const message = "System not ready - please wait for initialization"
      setMessage(message)
      announceToScreenReader(message)
      return
    }

    try {
      await mediaPipeRef.current.start()
      setIsActive(true)
      const message = "Gesture recognition active - show your hands"
      setMessage(message)
      announceToScreenReader("Gesture recognition started. Position your hands in front of the camera.")
    } catch (error) {
      console.error("Failed to start recognition:", error)
      const message = `Failed to start: ${error.message}`
      setMessage(message)
      announceToScreenReader(`Failed to start gesture recognition: ${error.message}`)
    }
  }

  const stopRecognition = () => {
    if (mediaPipeRef.current) {
      mediaPipeRef.current.stop()
    }
    setIsActive(false)
    setCurrentPrediction(null)
    setHandsDetected([])
    const message = "Gesture recognition stopped"
    setMessage(message)
    announceToScreenReader("Gesture recognition stopped")
  }

  const trainModel = async () => {
    if (!gestureClassifier.isLoaded) {
      setMessage("Classifier not ready")
      return
    }

    setMessage("Training model with your gesture data...")
    
    try {
      // Fetch user's gesture samples
      const response = await fetch(`${API_BASE_URL}/api/gestures`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      })

      if (!response.ok) {
        throw new Error("Failed to fetch gesture data")
      }

      const gestureData = await response.json()
      
      if (gestureData.length < 10) {
        setMessage("Need at least 10 gesture samples to train the model")
        return
      }

      // Train the model
      await gestureClassifier.trainModel(gestureData, (progress) => {
        setMessage(`Training... Epoch ${progress.epoch}/${progress.totalEpochs} - Accuracy: ${(progress.accuracy * 100).toFixed(1)}%`)
      })

      setModelInfo(gestureClassifier.getModelInfo())
      setMessage("Model training completed successfully!")
      
    } catch (error) {
      console.error("Training error:", error)
      setMessage(`Training failed: ${error.message}`)
    }
  }

  const cleanup = () => {
    if (mediaPipeRef.current) {
      mediaPipeRef.current.cleanup()
      mediaPipeRef.current = null
    }
    // Note: Don't dispose gestureClassifier as it's a singleton
  }

  const toggleRecognition = () => {
    if (isActive) {
      stopRecognition()
    } else {
      startRecognition()
    }
  }

  return (
    <div className="space-y-6" role="region" aria-label="Gesture recognition system">
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Real-time Gesture Recognition</h2>
        <p className="text-muted-foreground">
          AI-powered gesture recognition using MediaPipe and TensorFlow.js
        </p>
      </div>

      {showVisualization && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Camera Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" aria-hidden="true" />
                Live Recognition
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative" role="region" aria-label="Camera feed and gesture visualization">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  style={{ display: "none" }}
                  aria-hidden="true"
                />
                <canvas 
                  ref={canvasRef} 
                  width={640} 
                  height={480} 
                  className={`w-full h-auto border-2 border-green-500 rounded-lg ${isActive ? "block" : "hidden"}`}
                  role="img"
                  aria-label={isActive ? "Live camera feed showing hand tracking and gesture recognition" : "Camera feed inactive"}
                />
                {!isActive && (
                  <div className="flex flex-col items-center justify-center h-64 bg-muted rounded-lg" role="status" aria-label="Camera inactive">
                    <Hand className="h-12 w-12 text-muted-foreground mb-4" aria-hidden="true" />
                    <p className="text-center text-muted-foreground mb-2">
                      Gesture recognition camera will appear here
                    </p>
                    <p className="text-center text-sm text-muted-foreground">
                      Real-time hand tracking with AI gesture classification
                    </p>
                  </div>
                )}
                
                {/* Real-time prediction overlay */}
                {isActive && currentPrediction && (
                  <div 
                    className="absolute top-4 right-4 bg-background/90 backdrop-blur-sm rounded-lg p-4 min-w-48"
                    role="status"
                    aria-live="polite"
                    aria-label="Current gesture prediction"
                  >
                    <div className="space-y-3">
                      <div className="text-center">
                        <Badge 
                          variant="default" 
                          className="text-lg px-3 py-1"
                          role="status"
                          aria-label={`Recognized gesture: ${getGestureLabels().find(g => g.value === currentPrediction.topPrediction.label)?.label || currentPrediction.topPrediction.label}`}
                        >
                          {getGestureLabels().find(g => g.value === currentPrediction.topPrediction.label)?.label || currentPrediction.topPrediction.label}
                        </Badge>
                        <div className="mt-2">
                          <Progress 
                            value={currentPrediction.topPrediction.confidence * 100} 
                            className="h-2"
                            aria-label={`Confidence level: ${(currentPrediction.topPrediction.confidence * 100).toFixed(1)} percent`}
                          />
                          <p className="text-sm text-muted-foreground mt-1" aria-hidden="true">
                            {(currentPrediction.topPrediction.confidence * 100).toFixed(1)}% confidence
                          </p>
                        </div>
                      </div>
                      
                      <Separator />
                      
                      {/* Top 3 predictions */}
                      <div className="space-y-2" role="region" aria-label="Alternative predictions">
                        <p className="text-xs font-medium text-muted-foreground">Top Predictions:</p>
                        {currentPrediction.predictions.slice(0, 3).map((pred, index) => (
                          <div key={index} className="flex justify-between items-center text-sm" role="listitem">
                            <span className="truncate" aria-label={`Prediction ${index + 1}: ${getGestureLabels().find(g => g.value === pred.label)?.label || pred.label}`}>
                              {getGestureLabels().find(g => g.value === pred.label)?.label || pred.label}
                            </span>
                            <Badge 
                              variant="outline" 
                              className="ml-2"
                              aria-label={`${(pred.confidence * 100).toFixed(1)} percent confidence`}
                            >
                              {(pred.confidence * 100).toFixed(1)}%
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Controls and Info Section */}
          <div className="space-y-6">
            {/* Control Buttons */}
            <Card>
              <CardHeader>
                <CardTitle>Controls</CardTitle>
                <CardDescription>
                  Use these controls to start gesture recognition or train the AI model
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-2" role="group" aria-label="Gesture recognition controls">
                  <Button 
                    onClick={toggleRecognition}
                    disabled={isInitializing || !gestureClassifier.isLoaded}
                    variant={isActive ? "destructive" : "default"}
                    className="flex-1"
                    aria-label={isActive ? "Stop gesture recognition" : "Start gesture recognition"}
                    aria-describedby="recognition-status"
                  >
                    {isInitializing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        Initializing...
                      </>
                    ) : isActive ? (
                      <>
                        <Square className="mr-2 h-4 w-4" aria-hidden="true" />
                        Stop Recognition
                      </>
                    ) : (
                      <>
                        <Play className="mr-2 h-4 w-4" aria-hidden="true" />
                        Start Recognition
                      </>
                    )}
                  </Button>

                  <Button 
                    onClick={trainModel}
                    disabled={isInitializing || gestureClassifier.isTraining || !gestureClassifier.isLoaded}
                    variant="secondary"
                    className="flex-1"
                    aria-label="Train the AI model with your gesture data"
                    aria-describedby="training-status"
                  >
                    {gestureClassifier.isTraining ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        Training...
                      </>
                    ) : (
                      <>
                        <Brain className="mr-2 h-4 w-4" aria-hidden="true" />
                        Train Model
                      </>
                    )}
                  </Button>
                </div>

                {message && (
                  <Alert role="status" aria-live="polite">
                    <AlertDescription id="recognition-status">{message}</AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

            {/* Model Information */}
            {modelInfo && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="h-5 w-5" />
                    Model Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Status:</span>
                      <Badge variant={modelInfo.isLoaded ? "default" : "secondary"}>
                        {modelInfo.isLoaded ? (
                          <>
                            <CheckCircle className="mr-1 h-3 w-3" />
                            Ready
                          </>
                        ) : (
                          <>
                            <AlertCircle className="mr-1 h-3 w-3" />
                            Loading
                          </>
                        )}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Classes:</span>
                      <span className="text-sm">{modelInfo.gestureLabels.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Parameters:</span>
                      <span className="text-sm">{modelInfo.totalParams.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium">Backend:</span>
                      <span className="text-sm">{modelInfo.backend}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Prediction History */}
            {predictionHistory.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Recent Predictions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {predictionHistory.slice(-5).reverse().map((pred, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Target className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium">
                            {getGestureLabels().find(g => g.value === pred.topPrediction.label)?.label || pred.topPrediction.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">
                            {(pred.topPrediction.confidence * 100).toFixed(1)}%
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {new Date(pred.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  )
}