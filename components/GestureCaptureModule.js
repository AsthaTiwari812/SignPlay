"use client"

import { useRef, useEffect, useState } from "react"
import { useAuth } from "@/utils/auth-context"
import { gestureAPI } from "@/utils/api"
import { ErrorHandler } from "@/utils/errorHandler"
import MediaPipeHandsManager from "@/utils/mediapipe"
import GestureRecognition from "./GestureRecognition"
import { 
  prepareGestureForStorage, 
  validateGestureQuality, 
  getGestureLabels,
  calculateCaptureStats 
} from "@/utils/gestureCapture"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { 
  Camera, 
  CameraOff, 
  Hand, 
  Trash2, 
  RefreshCw, 
  Play, 
  Square, 
  CheckCircle, 
  AlertCircle,
  Target,
  Timer,
  BarChart3,
  Loader2
} from "lucide-react"

export default function GestureCaptureModule() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const mediaPipeRef = useRef(null)
  const [isCapturing, setIsCapturing] = useState(false)
  const [sampleCount, setSampleCount] = useState(0)
  const [gestureLabel, setGestureLabel] = useState("0")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [handsDetected, setHandsDetected] = useState([])
  const [isInitializing, setIsInitializing] = useState(false)
  const [mediaPipeReady, setMediaPipeReady] = useState(false)
  const [currentGestureData, setCurrentGestureData] = useState(null)
  const [gestureQuality, setGestureQuality] = useState(null)
  const [capturedSamples, setCapturedSamples] = useState([])
  const [captureStats, setCaptureStats] = useState(null)
  const [autoCapture, setAutoCapture] = useState(false)
  const [captureCountdown, setCaptureCountdown] = useState(0)
  const { user } = useAuth()

  useEffect(() => {
    if (isCapturing && !mediaPipeReady) {
      initializeMediaPipe()
    } else if (isCapturing && mediaPipeReady) {
      startCapture()
    }
    
    return () => {
      cleanup()
    }
  }, [isCapturing])

  // Load existing gesture samples on mount
  useEffect(() => {
    loadExistingGestures()
    
    return () => {
      cleanup()
    }
  }, [])

  const loadExistingGestures = async () => {
    try {
      const response = await gestureAPI.getGestures()
      
      // Handle new response format with pagination
      const samples = response.samples || response // Backward compatibility
      const stats = response.stats || {}
      
      setCapturedSamples(samples)
      setSampleCount(stats.totalSamples || samples.length)
      setCaptureStats(calculateCaptureStats(samples))
      setMessage(`Loaded ${samples.length} gesture samples (${stats.totalSamples || samples.length} total)`)
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'loadExistingGestures')
      setMessage(`Failed to load gestures: ${handled.message}`)
      console.error("Failed to load existing gestures:", error)
    }
  }

  const initializeMediaPipe = async () => {
    if (isInitializing || mediaPipeReady) return
    
    setIsInitializing(true)
    setMessage("Initializing MediaPipe Hands...")
    
    try {
      if (!videoRef.current || !canvasRef.current) {
        throw new Error("Video or canvas element not ready")
      }

      // Create MediaPipe Hands manager
      mediaPipeRef.current = new MediaPipeHandsManager()
      
      // Initialize with callback for hand detection results
      await mediaPipeRef.current.initialize(
        videoRef.current,
        canvasRef.current,
        handleHandDetectionResults
      )
      
      setMediaPipeReady(true)
      setMessage("MediaPipe Hands initialized successfully")
      
      // Start capture after initialization
      await startCapture()
    } catch (error) {
      console.error("MediaPipe initialization error:", error)
      setMessage(`Failed to initialize MediaPipe: ${error.message}`)
      setIsCapturing(false)
    } finally {
      setIsInitializing(false)
    }
  }

  const handleHandDetectionResults = (results) => {
    setHandsDetected(results.hands)
    setCurrentGestureData(results)
    
    // Validate gesture quality in real-time
    const quality = validateGestureQuality(results)
    setGestureQuality(quality)
    
    // Update UI with detection info
    if (results.hands.length > 0) {
      const handInfo = results.hands.map(hand => 
        `${hand.handedness} hand (${(hand.confidence * 100).toFixed(1)}%)`
      ).join(", ")
      
      // Only update message if not showing other important messages
      if (!loading && !message.includes("Error") && !message.includes("Initializing")) {
        const qualityText = quality.isValid ? "Good quality" : "Poor quality";
        setMessage(`Detected: ${handInfo} - ${qualityText} (${quality.score.toFixed(0)}%)`)
      }
    } else if (!loading && !message.includes("Error") && !message.includes("Initializing")) {
      setMessage("No hands detected - position your hands in view")
      setGestureQuality(null)
    }

    // Auto-capture logic
    if (autoCapture && quality.isValid && quality.score >= 80 && captureCountdown === 0) {
      startCaptureCountdown()
    }
  }

  const startCaptureCountdown = () => {
    setCaptureCountdown(3)
    const countdown = setInterval(() => {
      setCaptureCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdown)
          if (currentGestureData && gestureQuality?.isValid) {
            captureSample()
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  const startCapture = async () => {
    if (!mediaPipeRef.current || !mediaPipeReady) {
      setMessage("MediaPipe not ready")
      return
    }

    try {
      await mediaPipeRef.current.start()
      setMessage("Camera started - show your hands to begin detection")
    } catch (error) {
      console.error("Camera start error:", error)
      setMessage(`Error starting camera: ${error.message}`)
      setIsCapturing(false)
    }
  }

  const stopCapture = () => {
    if (mediaPipeRef.current) {
      mediaPipeRef.current.stop()
    }
    setHandsDetected([])
    setMessage("Camera stopped")
  }

  const cleanup = () => {
    if (mediaPipeRef.current) {
      mediaPipeRef.current.cleanup()
      mediaPipeRef.current = null
    }
    setMediaPipeReady(false)
    setHandsDetected([])
  }

  const captureSample = async () => {
    if (!currentGestureData || !currentGestureData.hands.length) {
      setMessage("No hands detected - please position your hands in view")
      return
    }

    if (!gestureQuality?.isValid) {
      setMessage("Gesture quality too low - improve lighting and hand visibility")
      return
    }

    setLoading(true)
    try {
      // Prepare gesture data using utility function
      const processedGestureData = prepareGestureForStorage(
        currentGestureData, 
        gestureLabel, 
        user.id
      )

      // Use the API utility function
      const result = await gestureAPI.saveGesture(processedGestureData)
      
      // Update local state
      const newSample = { 
        ...processedGestureData, 
        _id: result.id,
        createdAt: new Date().toISOString()
      }
      const updatedSamples = [...capturedSamples, newSample]
      setCapturedSamples(updatedSamples)
      setCaptureStats(calculateCaptureStats(updatedSamples))
      
      setSampleCount(sampleCount + 1)
      setMessage(`Sample ${sampleCount + 1} captured for gesture "${gestureLabel}" - Quality: ${gestureQuality.score.toFixed(0)}%`)
      
      // Auto-advance to next gesture if we have enough samples
      const currentLabelSamples = updatedSamples.filter(s => s.label === gestureLabel).length
      if (currentLabelSamples >= 30) {
        const nextGesture = getGestureLabels().find(g => {
          const count = updatedSamples.filter(s => s.label === g.value).length
          return count < 30
        })
        if (nextGesture) {
          setGestureLabel(nextGesture.value)
          setMessage(`Great! Moving to next gesture: ${nextGesture.label}`)
        }
      }
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'captureSample')
      setMessage(`Error capturing sample: ${handled.message}`)
      console.error("Capture error:", error)
    } finally {
      setLoading(false)
    }
  }

  const toggleCapture = () => {
    if (isCapturing) {
      stopCapture()
      setIsCapturing(false)
    } else {
      setIsCapturing(true)
    }
  }

  const deleteSample = async (sampleId) => {
    if (!sampleId) return
    
    setLoading(true)
    try {
      await gestureAPI.deleteGesture(sampleId)
      
      // Update local state
      const updatedSamples = capturedSamples.filter(s => s._id !== sampleId)
      setCapturedSamples(updatedSamples)
      setCaptureStats(calculateCaptureStats(updatedSamples))
      setSampleCount(updatedSamples.length)
      
      setMessage("Sample deleted successfully")
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'deleteSample')
      setMessage(`Error deleting sample: ${handled.message}`)
      console.error("Delete error:", error)
    } finally {
      setLoading(false)
    }
  }

  const clearAllGestures = async () => {
    if (!confirm("Are you sure you want to delete all gesture samples? This cannot be undone.")) {
      return
    }
    
    setLoading(true)
    try {
      // Delete all samples one by one
      const deletePromises = capturedSamples.map(sample => 
        gestureAPI.deleteGesture(sample._id)
      )
      
      await Promise.all(deletePromises)
      
      // Clear local state
      setCapturedSamples([])
      setCaptureStats(null)
      setSampleCount(0)
      
      setMessage("All gesture samples cleared successfully")
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'clearAllGestures')
      setMessage(`Error clearing samples: ${handled.message}`)
      console.error("Clear error:", error)
      
      // Reload to get current state
      loadExistingGestures()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Gesture Capture Module</h1>
        <p className="text-muted-foreground text-lg">
          Record hand gestures to train the AI model and improve recognition accuracy
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Camera Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Camera Feed
            </CardTitle>
            <CardDescription>
              MediaPipe will detect and visualize hand landmarks in real-time
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                style={{ display: "none" }} // Hidden as MediaPipe draws on canvas
              />
              <canvas 
                ref={canvasRef} 
                width={640} 
                height={480} 
                className={`w-full h-auto border-2 border-border rounded-lg ${isCapturing ? "block" : "hidden"}`}
              />
              {!isCapturing && (
                <div className="flex flex-col items-center justify-center h-64 bg-muted rounded-lg">
                  <CameraOff className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-center text-muted-foreground">
                    Camera with hand tracking will appear here
                  </p>
                </div>
              )}
              
              {/* Hand detection status */}
              {isCapturing && (
                <div className="absolute top-4 left-4 bg-background/80 backdrop-blur-sm rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Hand className="h-4 w-4" />
                    <span className="font-medium">Hands Detected: {handsDetected.length}</span>
                  </div>
                  {handsDetected.map((hand, index) => (
                    <Badge key={index} variant="outline" className="mr-2 mb-1">
                      {hand.handedness} ({(hand.confidence * 100).toFixed(1)}%)
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Controls Section */}
        <Card>
          <CardHeader>
            <CardTitle>Capture Controls</CardTitle>
            <CardDescription>
              Configure gesture capture settings and manage samples
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Gesture Label Selection */}
            <div className="space-y-2">
              <Label htmlFor="gesture-select">Gesture Label</Label>
              <Select value={gestureLabel} onValueChange={setGestureLabel}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a gesture" />
                </SelectTrigger>
                <SelectContent>
                  {getGestureLabels().map((gesture) => (
                    <SelectItem key={gesture.value} value={gesture.value}>
                      {gesture.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                {getGestureLabels().find(g => g.value === gestureLabel)?.description}
              </p>
            </div>

            {/* Gesture Quality Indicator */}
            {gestureQuality && (
              <Card className={`border-2 ${gestureQuality.isValid ? 'border-green-500' : 'border-red-500'}`}>
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">Gesture Quality</span>
                    <Badge variant={gestureQuality.isValid ? "default" : "destructive"}>
                      {gestureQuality.score.toFixed(0)}%
                    </Badge>
                  </div>
                  <Progress value={gestureQuality.score} className="mb-2" />
                  {gestureQuality.issues.length > 0 && (
                    <div className="space-y-1">
                      {gestureQuality.issues.map((issue, index) => (
                        <p key={index} className="text-sm text-muted-foreground flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />
                          {issue}
                        </p>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Auto-capture toggle */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-base">Auto-capture</Label>
                <p className="text-sm text-muted-foreground">
                  Automatically capture when quality is good
                </p>
              </div>
              <Switch
                checked={autoCapture}
                onCheckedChange={setAutoCapture}
              />
            </div>

            {/* Capture countdown */}
            {captureCountdown > 0 && (
              <Alert>
                <Timer className="h-4 w-4" />
                <AlertDescription>
                  Auto-capturing in {captureCountdown} seconds...
                </AlertDescription>
              </Alert>
            )}

            {/* Control Buttons */}
            <div className="flex gap-2">
              <Button 
                onClick={toggleCapture}
                disabled={isInitializing}
                variant={isCapturing ? "destructive" : "default"}
                className="flex-1"
              >
                {isInitializing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Initializing...
                  </>
                ) : isCapturing ? (
                  <>
                    <Square className="mr-2 h-4 w-4" />
                    Stop Camera
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Start Camera
                  </>
                )}
              </Button>

              <Button 
                onClick={captureSample} 
                disabled={!isCapturing || loading || !handsDetected.length || isInitializing}
                variant="secondary"
                className="flex-1"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Capturing...
                  </>
                ) : (
                  <>
                    <Target className="mr-2 h-4 w-4" />
                    Capture Sample
                  </>
                )}
              </Button>
            </div>

            {/* MediaPipe Status */}
            {mediaPipeReady && (
              <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                <CheckCircle className="h-4 w-4" />
                <span>MediaPipe Hands Ready (Max hands: 2)</span>
              </div>
            )}

            {/* Sample Counter */}
            <Card>
              <CardContent className="pt-4">
                <div className="text-center space-y-2">
                  <div className="text-2xl font-bold">{sampleCount}</div>
                  <p className="text-sm text-muted-foreground">Samples Captured</p>
                  <p className="text-xs text-muted-foreground">Target: 30+ samples per gesture</p>
                </div>
              </CardContent>
            </Card>

            {message && (
              <Alert>
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Capture Statistics */}
      {captureStats && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Capture Statistics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">Total Samples:</span>
                  <span className="text-sm">{captureStats.totalSamples}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm font-medium">Average Quality:</span>
                  <span className="text-sm">{captureStats.averageQuality.toFixed(0)}%</span>
                </div>
              </div>
              
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Samples per Gesture:</h4>
                {Object.entries(captureStats.labelDistribution).map(([label, count]) => (
                  <div key={label} className="flex justify-between text-sm">
                    <span>{getGestureLabels().find(g => g.value === label)?.label || label}:</span>
                    <Badge variant="outline">{count}</Badge>
                  </div>
                ))}
              </div>
            </div>
            
            {captureStats.recommendations.length > 0 && (
              <>
                <Separator className="my-4" />
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Recommendations:</h4>
                  {captureStats.recommendations.map((rec, index) => (
                    <p key={index} className="text-sm text-muted-foreground">{rec}</p>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Gesture Library Management */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Gesture Library</CardTitle>
          <CardDescription>
            Manage your captured gesture samples
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Button 
              variant="outline"
              onClick={loadExistingGestures}
              disabled={loading}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh Library
            </Button>
            
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button 
                  variant="destructive"
                  disabled={loading || capturedSamples.length === 0}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Clear All Samples
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete all {capturedSamples.length} gesture samples. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={clearAllGestures} className="bg-red-600 hover:bg-red-700">
                    Delete All Samples
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
          
          {capturedSamples.length > 0 ? (
            <div className="space-y-4">
              <h4 className="font-medium">Recent Samples ({capturedSamples.length})</h4>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {capturedSamples.slice(-10).reverse().map((sample, index) => (
                  <Card key={sample._id || index} className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="secondary">
                        {getGestureLabels().find(g => g.value === sample.label)?.label || sample.label}
                      </Badge>
                      <Badge variant="outline">
                        {sample.metadata?.quality?.score?.toFixed(0) || 'N/A'}%
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      {sample.hands?.length || 0} hand(s) • {new Date(sample.createdAt).toLocaleTimeString()}
                    </p>
                    <Button 
                      size="sm"
                      variant="destructive"
                      onClick={() => deleteSample(sample._id)}
                      disabled={loading}
                      className="w-full"
                    >
                      <Trash2 className="mr-1 h-3 w-3" />
                      Delete
                    </Button>
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Hand className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No gesture samples captured yet</p>
              <p className="text-sm">Start capturing gestures to build your library</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Gesture Recognition Section */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Gesture Recognition Test</CardTitle>
          <CardDescription>
            Test the AI model with real-time gesture recognition
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GestureRecognition 
            onGestureRecognized={(prediction) => {
              console.log("Gesture recognized:", prediction)
            }}
            showVisualization={true}
          />
        </CardContent>
      </Card>
    </div>
  )
}
