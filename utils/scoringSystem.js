/**
 * Scoring and Metrics Calculation System
 * Handles response time tracking, accuracy measurement, steadiness calculation, and dexterity scoring
 */

class ScoringSystem {
  constructor() {
    this.sessionMetrics = {
      responseTimes: [],
      accuracyScores: [],
      steadinessData: [],
      confidenceScores: [],
      gestureConsistency: [],
      totalChallenges: 0,
      correctAnswers: 0
    }
  }

  /**
   * Reset metrics for a new session
   */
  resetSession() {
    this.sessionMetrics = {
      responseTimes: [],
      accuracyScores: [],
      steadinessData: [],
      confidenceScores: [],
      gestureConsistency: [],
      totalChallenges: 0,
      correctAnswers: 0
    };
  }

  /**
   * Record response time for a challenge
   * @param {number} startTime - Challenge start timestamp
   * @param {number} endTime - Response timestamp
   */
  recordResponseTime(startTime, endTime) {
    const responseTime = endTime - startTime;
    this.sessionMetrics.responseTimes.push(responseTime);
    return responseTime;
  }

  /**
   * Record accuracy for a gesture recognition attempt
   * @param {boolean} isCorrect - Whether the gesture was recognized correctly
   * @param {number} confidence - ML model confidence score (0-1)
   */
  recordAccuracy(isCorrect, confidence = 0) {
    this.sessionMetrics.totalChallenges++;
    if (isCorrect) {
      this.sessionMetrics.correctAnswers++;
    }
    this.sessionMetrics.accuracyScores.push(isCorrect ? 1 : 0);
    this.sessionMetrics.confidenceScores.push(confidence);
  }

  /**
   * Calculate steadiness based on gesture consistency
   * @param {Array} landmarkSequence - Array of hand landmark positions over time
   */
  calculateSteadiness(landmarkSequence) {
    if (!landmarkSequence || landmarkSequence.length < 2) {
      return 0;
    }

    let totalVariation = 0;
    let pointCount = 0;

    // Calculate variation for each landmark point
    for (let i = 0; i < landmarkSequence[0].length; i++) {
      const positions = landmarkSequence.map(frame => frame[i]);
      const variation = this.calculatePositionVariation(positions);
      totalVariation += variation;
      pointCount++;
    }

    // Convert variation to steadiness score (0-100, higher is better)
    const averageVariation = totalVariation / pointCount;
    const steadinessScore = Math.max(0, 100 - (averageVariation * 1000));
    
    this.sessionMetrics.steadinessData.push(steadinessScore);
    return steadinessScore;
  }

  /**
   * Calculate position variation for a single landmark point
   * @param {Array} positions - Array of {x, y, z} positions
   */
  calculatePositionVariation(positions) {
    if (positions.length < 2) return 0;

    const distances = [];
    for (let i = 1; i < positions.length; i++) {
      const prev = positions[i - 1];
      const curr = positions[i];
      const distance = Math.sqrt(
        Math.pow(curr.x - prev.x, 2) +
        Math.pow(curr.y - prev.y, 2) +
        Math.pow(curr.z - prev.z, 2)
      );
      distances.push(distance);
    }

    // Return average distance between consecutive positions
    return distances.reduce((sum, d) => sum + d, 0) / distances.length;
  }

  /**
   * Calculate overall dexterity score based on all metrics
   */
  calculateDexterityScore() {
    const accuracy = this.getAccuracyPercentage();
    const avgResponseTime = this.getAverageResponseTime();
    const avgSteadiness = this.getAverageSteadiness();
    const avgConfidence = this.getAverageConfidence();

    // Normalize response time (assume 3000ms is baseline, faster is better)
    const responseTimeScore = Math.max(0, 100 - ((avgResponseTime - 1000) / 20));
    
    // Weight the different components
    const weights = {
      accuracy: 0.4,        // 40% - most important
      steadiness: 0.25,     // 25% - gesture stability
      responseTime: 0.2,    // 20% - speed
      confidence: 0.15      // 15% - ML model confidence
    };

    const dexterityScore = (
      accuracy * weights.accuracy +
      avgSteadiness * weights.steadiness +
      Math.min(100, responseTimeScore) * weights.responseTime +
      (avgConfidence * 100) * weights.confidence
    );

    return Math.round(Math.max(0, Math.min(100, dexterityScore)));
  }

  /**
   * Get current accuracy percentage
   */
  getAccuracyPercentage() {
    if (this.sessionMetrics.totalChallenges === 0) return 0;
    return (this.sessionMetrics.correctAnswers / this.sessionMetrics.totalChallenges) * 100;
  }

  /**
   * Get average response time in milliseconds
   */
  getAverageResponseTime() {
    if (this.sessionMetrics.responseTimes.length === 0) return 0;
    const sum = this.sessionMetrics.responseTimes.reduce((acc, time) => acc + time, 0);
    return sum / this.sessionMetrics.responseTimes.length;
  }

  /**
   * Get average steadiness score
   */
  getAverageSteadiness() {
    if (this.sessionMetrics.steadinessData.length === 0) return 0;
    const sum = this.sessionMetrics.steadinessData.reduce((acc, score) => acc + score, 0);
    return sum / this.sessionMetrics.steadinessData.length;
  }

  /**
   * Get average confidence score
   */
  getAverageConfidence() {
    if (this.sessionMetrics.confidenceScores.length === 0) return 0;
    const sum = this.sessionMetrics.confidenceScores.reduce((acc, score) => acc + score, 0);
    return sum / this.sessionMetrics.confidenceScores.length;
  }

  /**
   * Get comprehensive session summary
   */
  getSessionSummary() {
    return {
      accuracy: this.getAccuracyPercentage(),
      averageResponseTime: this.getAverageResponseTime(),
      averageSteadiness: this.getAverageSteadiness(),
      averageConfidence: this.getAverageConfidence(),
      dexterityScore: this.calculateDexterityScore(),
      totalChallenges: this.sessionMetrics.totalChallenges,
      correctAnswers: this.sessionMetrics.correctAnswers,
      responseTimes: [...this.sessionMetrics.responseTimes],
      steadinessScores: [...this.sessionMetrics.steadinessData]
    };
  }

  /**
   * Record gesture consistency data for analysis
   * @param {Array} gestureData - Gesture landmark data
   * @param {string} expectedGesture - Expected gesture label
   * @param {string} recognizedGesture - Recognized gesture label
   */
  recordGestureConsistency(gestureData, expectedGesture, recognizedGesture) {
    const consistencyData = {
      timestamp: Date.now(),
      expected: expectedGesture,
      recognized: recognizedGesture,
      isMatch: expectedGesture === recognizedGesture,
      landmarkCount: gestureData ? gestureData.length : 0
    };
    
    this.sessionMetrics.gestureConsistency.push(consistencyData);
  }

  /**
   * Export session data for storage or analysis
   */
  exportSessionData() {
    return {
      sessionId: `session_${Date.now()}`,
      timestamp: new Date().toISOString(),
      metrics: this.getSessionSummary(),
      rawData: {
        responseTimes: this.sessionMetrics.responseTimes,
        accuracyScores: this.sessionMetrics.accuracyScores,
        steadinessData: this.sessionMetrics.steadinessData,
        confidenceScores: this.sessionMetrics.confidenceScores,
        gestureConsistency: this.sessionMetrics.gestureConsistency
      }
    };
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ScoringSystem;
} else if (typeof window !== 'undefined') {
  window.ScoringSystem = ScoringSystem;
}