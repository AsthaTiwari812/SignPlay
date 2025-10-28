"use client"

import { useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import MediaPipeHands from "../components/MediaPipeHands"
import { gestureAPI } from "../utils/api"
import "../styles/GestureCaptureModule.css"

function GestureCaptureModule({ user }) {
  const [gestureLabel, setGestureLabel] = useState("")
  const [sampleCount, setSampleCount] = useState(0)
  const [isCapturing, setIsCapturing] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const landmarksRef = useRef(null)
  const navigate = useNavigate()

  const handleLandmarksDetected = (landmarks) => {
    landmarksRef.current = landmarks
  }

  const handleCapture = async () => {
    if (!gestureLabel.trim()) {
      setError("Please enter a gesture label")
      return
    }

    if (!landmarksRef.current) {
      setError("No hand detected. Please show your hand to the camera.")
      return
    }

    setIsCapturing(true)
    setError("")
    setMessage("")

    try {
      await gestureAPI.saveSample(user.id, gestureLabel, landmarksRef.current)
      setSampleCount(sampleCount + 1)
      setMessage(`Sample captured! Total: ${sampleCount + 1}`)
      setTimeout(() => setMessage(""), 3000)
    } catch (err) {
      setError("Failed to save gesture sample")
      console.error(err)
    } finally {
      setIsCapturing(false)
    }
  }

  const handleClearLabel = () => {
    setGestureLabel("")
    setSampleCount(0)
    setMessage("")
    setError("")
  }

  return (
    <div className="capture-container">
      <div className="header">
        <button className="btn btn-secondary" onClick={() => navigate("/dashboard")}>
          ← Back
        </button>
        <h1>Gesture Capture</h1>
      </div>

      <div className="container">
        <div className="capture-card">
          <MediaPipeHands onLandmarksDetected={handleLandmarksDetected} />

          <div className="capture-controls">
            <div className="form-group">
              <label>Gesture Label (e.g., "0", "1", "2", "fist", "thumbs_up")</label>
              <input
                type="text"
                value={gestureLabel}
                onChange={(e) => setGestureLabel(e.target.value)}
                placeholder="Enter gesture label"
              />
            </div>

            <div className="button-group">
              <button className="btn btn-primary" onClick={handleCapture} disabled={!gestureLabel || isCapturing}>
                {isCapturing ? "Capturing..." : "Capture Sample"}
              </button>

              <button className="btn btn-secondary" onClick={handleClearLabel}>
                Clear
              </button>
            </div>

            <div className="stats">
              <p className="sample-count">
                Samples for "{gestureLabel}": {sampleCount}
              </p>
              <p className="hint">Capture at least 10-20 samples per gesture for best results</p>
            </div>

            {message && <div className="success">{message}</div>}
            {error && <div className="error">{error}</div>}
          </div>
        </div>
      </div>
    </div>
  )
}

export default GestureCaptureModule
