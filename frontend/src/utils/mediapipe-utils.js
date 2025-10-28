// Utility functions for MediaPipe hand landmark processing

export const normalizeLandmarks = (landmarks) => {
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

  // Normalize to 0-1 range
  return landmarks.map((lm) => ({
    x: (lm.x - minX) / width,
    y: (lm.y - minY) / height,
    z: lm.z || 0,
  }))
}

export const flattenLandmarks = (landmarks) => {
  return landmarks.flatMap((lm) => [lm.x, lm.y, lm.z])
}

export const calculateHandSteadiness = (landmarkHistory) => {
  if (landmarkHistory.length < 2) return 1.0

  let totalVariance = 0

  for (let i = 0; i < landmarkHistory[0].length; i++) {
    const values = landmarkHistory.map((lm) => lm[i])
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length
    totalVariance += variance
  }

  const avgVariance = totalVariance / landmarkHistory[0].length
  // Convert variance to steadiness score (0-1, where 1 is most steady)
  return Math.max(0, 1 - avgVariance * 10)
}

export const countFingers = (landmarks) => {
  if (!landmarks || landmarks.length < 21) return 0

  // Finger tip indices in MediaPipe hand landmarks
  const fingerTips = [4, 8, 12, 16, 20]
  const fingerPIPs = [3, 7, 11, 15, 19]

  let count = 0

  // Check each finger
  for (let i = 0; i < fingerTips.length; i++) {
    const tip = landmarks[fingerTips[i]]
    const pip = landmarks[fingerPIPs[i]]

    // If tip is above PIP (lower y value), finger is extended
    if (tip.y < pip.y) {
      count++
    }
  }

  return count
}
