/**
 * Gesture Capture Utility
 * Handles gesture data processing, normalization, and storage
 */

/**
 * Normalize landmark data for consistent gesture recognition
 * @param {Array} landmarks - Raw MediaPipe landmarks
 * @returns {Array} Normalized landmark coordinates
 */
export function normalizeLandmarks(landmarks) {
  if (!landmarks || landmarks.length === 0) {
    return [];
  }

  // Use wrist (landmark 0) as reference point
  const wrist = landmarks[0];
  
  // Calculate bounding box for scaling
  const xs = landmarks.map(l => l.x);
  const ys = landmarks.map(l => l.y);
  const zs = landmarks.map(l => l.z);
  
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  
  const width = maxX - minX;
  const height = maxY - minY;
  const depth = maxZ - minZ;
  
  // Normalize relative to wrist and scale to unit box
  return landmarks.map(landmark => ({
    x: width > 0 ? (landmark.x - wrist.x) / width : 0,
    y: height > 0 ? (landmark.y - wrist.y) / height : 0,
    z: depth > 0 ? (landmark.z - wrist.z) / depth : 0,
    visibility: landmark.visibility || 1.0
  }));
}

/**
 * Extract gesture features for machine learning
 * @param {Array} normalizedLandmarks - Normalized landmark data
 * @returns {Object} Feature vector for ML model
 */
export function extractGestureFeatures(normalizedLandmarks) {
  if (!normalizedLandmarks || normalizedLandmarks.length !== 21) {
    return null;
  }

  const features = {
    // Raw normalized coordinates (21 landmarks * 3 coordinates = 63 features)
    coordinates: normalizedLandmarks.flatMap(l => [l.x, l.y, l.z]),
    
    // Finger tip positions (5 landmarks: thumb, index, middle, ring, pinky)
    fingerTips: [4, 8, 12, 16, 20].map(i => normalizedLandmarks[i]),
    
    // Finger base positions
    fingerBases: [2, 5, 9, 13, 17].map(i => normalizedLandmarks[i]),
    
    // Palm landmarks
    palm: [0, 1, 5, 9, 13, 17].map(i => normalizedLandmarks[i]),
    
    // Calculate distances between key points
    distances: calculateKeyDistances(normalizedLandmarks),
    
    // Calculate angles between finger segments
    angles: calculateFingerAngles(normalizedLandmarks)
  };

  return features;
}

/**
 * Calculate distances between key landmarks
 * @param {Array} landmarks - Normalized landmarks
 * @returns {Array} Distance measurements
 */
function calculateKeyDistances(landmarks) {
  const distances = [];
  
  // Distances from wrist to finger tips
  const wrist = landmarks[0];
  const fingerTips = [4, 8, 12, 16, 20];
  
  fingerTips.forEach(tipIndex => {
    const tip = landmarks[tipIndex];
    const distance = Math.sqrt(
      Math.pow(tip.x - wrist.x, 2) +
      Math.pow(tip.y - wrist.y, 2) +
      Math.pow(tip.z - wrist.z, 2)
    );
    distances.push(distance);
  });
  
  // Distances between adjacent finger tips
  for (let i = 0; i < fingerTips.length - 1; i++) {
    const tip1 = landmarks[fingerTips[i]];
    const tip2 = landmarks[fingerTips[i + 1]];
    const distance = Math.sqrt(
      Math.pow(tip2.x - tip1.x, 2) +
      Math.pow(tip2.y - tip1.y, 2) +
      Math.pow(tip2.z - tip1.z, 2)
    );
    distances.push(distance);
  }
  
  return distances;
}

/**
 * Calculate angles between finger segments
 * @param {Array} landmarks - Normalized landmarks
 * @returns {Array} Angle measurements in radians
 */
function calculateFingerAngles(landmarks) {
  const angles = [];
  
  // Define finger joint sequences (base -> middle -> tip)
  const fingers = [
    [2, 3, 4],   // Thumb
    [5, 6, 7, 8], // Index
    [9, 10, 11, 12], // Middle
    [13, 14, 15, 16], // Ring
    [17, 18, 19, 20] // Pinky
  ];
  
  fingers.forEach(finger => {
    for (let i = 0; i < finger.length - 2; i++) {
      const p1 = landmarks[finger[i]];
      const p2 = landmarks[finger[i + 1]];
      const p3 = landmarks[finger[i + 2]];
      
      // Calculate angle at p2
      const v1 = { x: p1.x - p2.x, y: p1.y - p2.y, z: p1.z - p2.z };
      const v2 = { x: p3.x - p2.x, y: p3.y - p2.y, z: p3.z - p2.z };
      
      const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z;
      const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y + v1.z * v1.z);
      const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y + v2.z * v2.z);
      
      if (mag1 > 0 && mag2 > 0) {
        const angle = Math.acos(Math.max(-1, Math.min(1, dot / (mag1 * mag2))));
        angles.push(angle);
      }
    }
  });
  
  return angles;
}

/**
 * Validate gesture data quality
 * @param {Object} gestureData - Gesture data to validate
 * @returns {Object} Validation result with score and issues
 */
export function validateGestureQuality(gestureData) {
  const validation = {
    score: 0,
    maxScore: 100,
    issues: [],
    isValid: false
  };

  if (!gestureData || !gestureData.hands || gestureData.hands.length === 0) {
    validation.issues.push("No hands detected");
    return validation;
  }

  let totalScore = 0;
  let handCount = 0;

  gestureData.hands.forEach((hand, index) => {
    let handScore = 0;
    
    // Check confidence score (0-30 points)
    if (hand.confidence >= 0.8) {
      handScore += 30;
    } else if (hand.confidence >= 0.6) {
      handScore += 20;
    } else if (hand.confidence >= 0.4) {
      handScore += 10;
    } else {
      validation.issues.push(`Hand ${index + 1}: Low confidence (${(hand.confidence * 100).toFixed(1)}%)`);
    }
    
    // Check landmark visibility (0-25 points)
    if (hand.landmarks && hand.landmarks.normalized) {
      const visibleLandmarks = hand.landmarks.normalized.filter(l => l.visibility > 0.5).length;
      const visibilityRatio = visibleLandmarks / 21;
      
      if (visibilityRatio >= 0.9) {
        handScore += 25;
      } else if (visibilityRatio >= 0.8) {
        handScore += 20;
      } else if (visibilityRatio >= 0.7) {
        handScore += 15;
      } else {
        validation.issues.push(`Hand ${index + 1}: Poor landmark visibility (${(visibilityRatio * 100).toFixed(1)}%)`);
      }
    }
    
    // Check hand stability (0-25 points) - placeholder for future implementation
    handScore += 20; // Assume good stability for now
    
    // Check gesture completeness (0-20 points)
    if (hand.landmarks && hand.landmarks.boundingBox) {
      const bbox = hand.landmarks.boundingBox;
      if (bbox.width > 0.1 && bbox.height > 0.1) {
        handScore += 20;
      } else {
        validation.issues.push(`Hand ${index + 1}: Hand appears too small or incomplete`);
      }
    }
    
    totalScore += handScore;
    handCount++;
  });

  validation.score = handCount > 0 ? totalScore / handCount : 0;
  validation.isValid = validation.score >= 60; // Require at least 60% quality

  return validation;
}

/**
 * Prepare gesture data for storage
 * @param {Object} rawGestureData - Raw gesture data from MediaPipe
 * @param {string} label - Gesture label
 * @param {string} userId - User ID
 * @returns {Object} Formatted gesture data for API
 */
export function prepareGestureForStorage(rawGestureData, label, userId) {
  const timestamp = Date.now();
  
  // Validate gesture quality
  const validation = validateGestureQuality(rawGestureData);
  
  const processedHands = rawGestureData.hands.map(hand => {
    const normalizedLandmarks = normalizeLandmarks(hand.landmarks.raw);
    const features = extractGestureFeatures(normalizedLandmarks);
    
    return {
      handedness: hand.handedness,
      confidence: hand.confidence,
      landmarks: {
        raw: hand.landmarks.raw,
        normalized: normalizedLandmarks,
        boundingBox: hand.landmarks.boundingBox,
        center: hand.landmarks.center
      },
      features: features
    };
  });

  return {
    userId,
    label,
    timestamp,
    hands: processedHands,
    metadata: {
      imageWidth: rawGestureData.imageWidth,
      imageHeight: rawGestureData.imageHeight,
      handCount: rawGestureData.hands.length,
      quality: validation
    }
  };
}

/**
 * Get gesture label options
 * @returns {Array} Available gesture labels
 */
export function getGestureLabels() {
  return [
    { value: "0", label: "0 - Zero", description: "Closed fist" },
    { value: "1", label: "1 - One", description: "Index finger up" },
    { value: "2", label: "2 - Two", description: "Peace sign / Victory" },
    { value: "3", label: "3 - Three", description: "Three fingers up" },
    { value: "4", label: "4 - Four", description: "Four fingers up" },
    { value: "5", label: "5 - Five", description: "Open hand" },
    { value: "6", label: "6 - Six", description: "Thumb and pinky" },
    { value: "7", label: "7 - Seven", description: "Seven fingers" },
    { value: "8", label: "8 - Eight", description: "Eight fingers" },
    { value: "9", label: "9 - Nine", description: "Nine fingers" },
    { value: "thumbs_up", label: "👍 Thumbs Up", description: "Approval gesture" },
    { value: "thumbs_down", label: "👎 Thumbs Down", description: "Disapproval gesture" },
    { value: "ok", label: "👌 OK Sign", description: "Thumb and index circle" },
    { value: "peace", label: "✌️ Peace", description: "V for victory" },
    { value: "rock", label: "🤘 Rock On", description: "Rock and roll sign" },
    { value: "point", label: "👉 Point", description: "Pointing gesture" }
  ];
}

/**
 * Calculate gesture capture statistics
 * @param {Array} capturedSamples - Array of captured gesture samples
 * @returns {Object} Statistics summary
 */
export function calculateCaptureStats(capturedSamples) {
  if (!capturedSamples || capturedSamples.length === 0) {
    return {
      totalSamples: 0,
      labelDistribution: {},
      averageQuality: 0,
      handednessDistribution: {},
      recommendations: ["Start capturing gesture samples to see statistics"]
    };
  }

  const stats = {
    totalSamples: capturedSamples.length,
    labelDistribution: {},
    qualityScores: [],
    handednessDistribution: { Left: 0, Right: 0, Both: 0 },
    recommendations: []
  };

  capturedSamples.forEach(sample => {
    // Count by label
    stats.labelDistribution[sample.label] = (stats.labelDistribution[sample.label] || 0) + 1;
    
    // Track quality
    if (sample.metadata && sample.metadata.quality) {
      stats.qualityScores.push(sample.metadata.quality.score);
    }
    
    // Track handedness
    if (sample.hands) {
      if (sample.hands.length === 1) {
        stats.handednessDistribution[sample.hands[0].handedness]++;
      } else if (sample.hands.length === 2) {
        stats.handednessDistribution.Both++;
      }
    }
  });

  // Calculate average quality
  stats.averageQuality = stats.qualityScores.length > 0 
    ? stats.qualityScores.reduce((a, b) => a + b, 0) / stats.qualityScores.length 
    : 0;

  // Generate recommendations
  const minSamplesPerLabel = 30;
  const lowQualityThreshold = 70;
  
  Object.entries(stats.labelDistribution).forEach(([label, count]) => {
    if (count < minSamplesPerLabel) {
      stats.recommendations.push(`Capture more samples for gesture "${label}" (${count}/${minSamplesPerLabel})`);
    }
  });

  if (stats.averageQuality < lowQualityThreshold) {
    stats.recommendations.push("Improve gesture quality by ensuring good lighting and clear hand visibility");
  }

  if (stats.recommendations.length === 0) {
    stats.recommendations.push("Great job! Your gesture samples look good.");
  }

  return stats;
}