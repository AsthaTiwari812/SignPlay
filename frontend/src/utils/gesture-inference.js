import * as tf from "@tensorflow/tfjs"
import "@tensorflow/tfjs-backend-webgl"

class GestureInference {
  constructor() {
    this.model = null
    this.metadata = null
    this.scaler = null
    this.landmarkHistory = []
    this.maxHistoryLength = 5
  }

  async loadModel(modelPath = "/models/gesture_model_tfjs/model.json", metadataPath = "/models/model_metadata.json") {
    try {
      // Load model
      this.model = await tf.loadLayersModel(modelPath)
      console.log("Model loaded successfully")

      // Load metadata
      const response = await fetch(metadataPath)
      this.metadata = await response.json()
      console.log("Metadata loaded successfully")

      return true
    } catch (error) {
      console.error("Error loading model:", error)
      return false
    }
  }

  normalizeLandmarks(landmarks) {
    if (!landmarks || landmarks.length === 0) return []

    // Find bounding box
    let minX = Number.POSITIVE_INFINITY,
      maxX = Number.NEGATIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY,
      maxY = Number.NEGATIVE_INFINITY

    landmarks.forEach((lm) => {
      minX = Math.min(minX, lm.x)
      maxX = Math.max(maxX, lm.x)
      minY = Math.min(minY, lm.y)
      maxY = Math.max(maxY, lm.y)
    })

    const width = maxX - minX || 1
    const height = maxY - minY || 1

    return landmarks.map((lm) => ({
      x: (lm.x - minX) / width,
      y: (lm.y - minY) / height,
      z: lm.z || 0,
    }))
  }

  flattenLandmarks(landmarks) {
    return landmarks.flatMap((lm) => [lm.x, lm.y, lm.z])
  }

  standardizeFeatures(features) {
    if (!this.metadata) return features

    const mean = this.metadata.scaler_mean
    const scale = this.metadata.scaler_scale

    return features.map((val, idx) => (val - mean[idx]) / scale[idx])
  }

  predict(landmarks) {
    if (!this.model || !landmarks) return null

    try {
      // Normalize landmarks
      const normalized = this.normalizeLandmarks(landmarks)

      // Flatten
      const flattened = this.flattenLandmarks(normalized)

      // Standardize
      const standardized = this.standardizeFeatures(flattened)

      // Add to history
      this.landmarkHistory.push(standardized)
      if (this.landmarkHistory.length > this.maxHistoryLength) {
        this.landmarkHistory.shift()
      }

      // Use average of recent predictions for smoothing
      const avgFeatures = this.averageHistory()

      // Predict
      const input = tf.tensor2d([avgFeatures])
      const predictions = this.model.predict(input)
      const probabilities = predictions.dataSync()

      // Get top prediction
      let maxProb = 0
      let maxIdx = 0
      for (let i = 0; i < probabilities.length; i++) {
        if (probabilities[i] > maxProb) {
          maxProb = probabilities[i]
          maxIdx = i
        }
      }

      const gesture = this.metadata.index_to_label[maxIdx]
      const confidence = maxProb

      // Cleanup
      input.dispose()
      predictions.dispose()

      return {
        gesture,
        confidence,
        allPredictions: Array.from(probabilities),
      }
    } catch (error) {
      console.error("Error during prediction:", error)
      return null
    }
  }

  averageHistory() {
    if (this.landmarkHistory.length === 0) return []

    const length = this.landmarkHistory[0].length
    const average = new Array(length).fill(0)

    for (const features of this.landmarkHistory) {
      for (let i = 0; i < length; i++) {
        average[i] += features[i]
      }
    }

    return average.map((val) => val / this.landmarkHistory.length)
  }

  countFingers(landmarks) {
    if (!landmarks || landmarks.length < 21) return 0

    const fingerTips = [4, 8, 12, 16, 20]
    const fingerPIPs = [3, 7, 11, 15, 19]

    let count = 0

    for (let i = 0; i < fingerTips.length; i++) {
      const tip = landmarks[fingerTips[i]]
      const pip = landmarks[fingerPIPs[i]]

      if (tip.y < pip.y) {
        count++
      }
    }

    return count
  }

  dispose() {
    if (this.model) {
      this.model.dispose()
    }
  }
}

export default GestureInference
