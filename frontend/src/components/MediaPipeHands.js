"use client"

import { useEffect, useRef } from "react"
import { Hands, HAND_CONNECTIONS } from "@mediapipe/hands"
import { drawConnectors, drawLandmarks } from "@mediapipe/drawing_utils"
import { Camera } from "@mediapipe/camera_utils"

function MediaPipeHands({ onLandmarksDetected, isCapturing }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const handsRef = useRef(null)
  const cameraRef = useRef(null)

  useEffect(() => {
    const hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    })

    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    })

    hands.onResults(onResults)
    handsRef.current = hands

    if (videoRef.current) {
      const camera = new Camera(videoRef.current, {
        onFrame: async () => {
          await hands.send({ image: videoRef.current })
        },
        width: 640,
        height: 480,
      })
      cameraRef.current = camera
      camera.start()
    }

    return () => {
      if (cameraRef.current) {
        cameraRef.current.stop()
      }
    }
  }, [])

  const onResults = (results) => {
    const canvasElement = canvasRef.current
    const canvasCtx = canvasElement.getContext("2d")

    canvasCtx.save()
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height)
    canvasCtx.drawImage(results.image, 0, 0, canvasElement.width, canvasElement.height)

    if (results.multiHandLandmarks) {
      for (const landmarks of results.multiHandLandmarks) {
        drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, {
          color: "#00FF00",
          lineWidth: 5,
        })
        drawLandmarks(canvasCtx, landmarks, { color: "#FF0000", lineWidth: 2 })

        // Extract landmark coordinates
        const landmarkCoords = landmarks.map((lm) => ({
          x: lm.x,
          y: lm.y,
          z: lm.z,
        }))

        if (onLandmarksDetected) {
          onLandmarksDetected(landmarkCoords)
        }
      }
    }

    canvasCtx.restore()
  }

  return (
    <div className="mediapipe-container">
      <video ref={videoRef} style={{ display: "none" }} />
      <canvas ref={canvasRef} width={640} height={480} className="mediapipe-canvas" />
    </div>
  )
}

export default MediaPipeHands
