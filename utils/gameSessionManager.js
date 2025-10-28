"use client"

import { gameAPI } from "./api"
import { ErrorHandler } from "./errorHandler"
import progressSync from "./progressSync"

/**
 * Game Session Manager
 * Handles game session creation, state management, and challenge generation
 */
class GameSessionManager {
  constructor() {
    this.currentSession = null
    this.challenges = []
    this.currentChallengeIndex = 0
    this.sessionStartTime = null
    this.challengeStartTime = null
    this.gameState = 'idle' // idle, active, paused, completed
    this.sessionResults = []
    this.listeners = new Map()
    
    // Initialize progress synchronization
    progressSync.initialize()
  }

  /**
   * Create a new game session
   * @param {Object} options - Session configuration options
   * @returns {Promise<Object>} Session data
   */
  async createSession(options = {}) {
    try {
      const {
        challengeCount = 10,
        difficulty = 'medium',
        gestureTypes = ['basic'],
        timeLimit = 30000 // 30 seconds per challenge
      } = options

      // Create session on backend using API utility
      const response = await gameAPI.createSession()

      this.currentSession = {
        id: response.session_id,
        challengeCount,
        difficulty,
        gestureTypes,
        timeLimit,
        startTime: Date.now(),
        status: 'active'
      }

      // Generate challenges for this session
      this.challenges = this.generateChallenges(challengeCount, difficulty, gestureTypes)
      this.currentChallengeIndex = 0
      this.sessionStartTime = Date.now()
      this.gameState = 'active'
      this.sessionResults = []

      this.emit('sessionCreated', this.currentSession)
      this.emit('stateChanged', { state: this.gameState, session: this.currentSession })

      return this.currentSession
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'createSession')
      console.error('Failed to create game session:', error)
      throw new Error(handled.message)
    }
  }

  /**
   * Generate challenges for the game session
   * @param {number} count - Number of challenges to generate
   * @param {string} difficulty - Difficulty level
   * @param {Array} gestureTypes - Types of gestures to include
   * @returns {Array} Array of challenge objects
   */
  generateChallenges(count, difficulty, gestureTypes) {
    const gestureLibrary = this.getGestureLibrary(gestureTypes, difficulty)
    const challenges = []

    for (let i = 0; i < count; i++) {
      const challenge = this.createChallenge(gestureLibrary, difficulty, i + 1)
      challenges.push(challenge)
    }

    return challenges
  }

  /**
   * Get gesture library based on types and difficulty
   * @param {Array} gestureTypes - Types of gestures
   * @param {string} difficulty - Difficulty level
   * @returns {Array} Available gestures
   */
  getGestureLibrary(gestureTypes, difficulty) {
    const basicGestures = [
      { id: 'thumbs_up', name: 'Thumbs Up', description: 'Show a thumbs up gesture' },
      { id: 'peace', name: 'Peace Sign', description: 'Make a peace sign with two fingers' },
      { id: 'ok', name: 'OK Sign', description: 'Make an OK sign with thumb and index finger' },
      { id: 'pointing', name: 'Pointing', description: 'Point with your index finger' },
      { id: 'open_hand', name: 'Open Hand', description: 'Show an open palm' }
    ]

    const intermediateGestures = [
      { id: 'rock', name: 'Rock', description: 'Make a rock/fist gesture' },
      { id: 'paper', name: 'Paper', description: 'Show a flat open hand' },
      { id: 'scissors', name: 'Scissors', description: 'Make scissors with two fingers' },
      { id: 'call_me', name: 'Call Me', description: 'Make a phone gesture with thumb and pinky' },
      { id: 'heart', name: 'Heart', description: 'Make a heart shape with both hands' }
    ]

    const advancedGestures = [
      { id: 'letter_a', name: 'Letter A', description: 'Sign the letter A in ASL' },
      { id: 'letter_b', name: 'Letter B', description: 'Sign the letter B in ASL' },
      { id: 'letter_c', name: 'Letter C', description: 'Sign the letter C in ASL' },
      { id: 'hello', name: 'Hello', description: 'Sign "hello" in sign language' },
      { id: 'thank_you', name: 'Thank You', description: 'Sign "thank you" in sign language' }
    ]

    let availableGestures = []

    if (gestureTypes.includes('basic')) {
      availableGestures = [...availableGestures, ...basicGestures]
    }
    if (gestureTypes.includes('intermediate') && (difficulty === 'medium' || difficulty === 'hard')) {
      availableGestures = [...availableGestures, ...intermediateGestures]
    }
    if (gestureTypes.includes('advanced') && difficulty === 'hard') {
      availableGestures = [...availableGestures, ...advancedGestures]
    }

    return availableGestures.length > 0 ? availableGestures : basicGestures
  }

  /**
   * Create a single challenge
   * @param {Array} gestureLibrary - Available gestures
   * @param {string} difficulty - Difficulty level
   * @param {number} challengeNumber - Challenge sequence number
   * @returns {Object} Challenge object
   */
  createChallenge(gestureLibrary, difficulty, challengeNumber) {
    const gesture = gestureLibrary[Math.floor(Math.random() * gestureLibrary.length)]
    
    const timeMultiplier = {
      'easy': 1.5,
      'medium': 1.0,
      'hard': 0.7
    }

    const baseTime = 30000 // 30 seconds
    const timeLimit = baseTime * (timeMultiplier[difficulty] || 1.0)

    return {
      id: `challenge_${challengeNumber}`,
      number: challengeNumber,
      gesture: gesture,
      timeLimit: timeLimit,
      prompt: `Perform the "${gesture.name}" gesture`,
      description: gesture.description,
      startTime: null,
      endTime: null,
      userResponse: null,
      isCorrect: null,
      responseTime: null,
      confidence: null
    }
  }

  /**
   * Get the current challenge
   * @returns {Object|null} Current challenge or null if no active session
   */
  getCurrentChallenge() {
    if (!this.currentSession || this.currentChallengeIndex >= this.challenges.length) {
      return null
    }
    return this.challenges[this.currentChallengeIndex]
  }

  /**
   * Start the current challenge
   * @returns {Object|null} Started challenge
   */
  startCurrentChallenge() {
    const challenge = this.getCurrentChallenge()
    if (!challenge) return null

    challenge.startTime = Date.now()
    this.challengeStartTime = challenge.startTime

    this.emit('challengeStarted', challenge)
    
    // Set timeout for challenge
    setTimeout(() => {
      if (challenge.endTime === null) {
        this.timeoutChallenge()
      }
    }, challenge.timeLimit)

    return challenge
  }

  /**
   * Process gesture recognition result for current challenge
   * @param {Object} gestureResult - Gesture recognition result
   * @returns {Object} Challenge result
   */
  processGestureResponse(gestureResult) {
    const challenge = this.getCurrentChallenge()
    if (!challenge || challenge.endTime !== null) {
      return null
    }

    const endTime = Date.now()
    const responseTime = endTime - challenge.startTime
    const expectedGestureId = challenge.gesture.id
    const recognizedGestureId = gestureResult.topPrediction?.label
    const confidence = gestureResult.topPrediction?.confidence || 0

    // Determine if response is correct
    const isCorrect = recognizedGestureId === expectedGestureId && confidence > 0.7

    // Update challenge with results
    challenge.endTime = endTime
    challenge.userResponse = recognizedGestureId
    challenge.isCorrect = isCorrect
    challenge.responseTime = responseTime
    challenge.confidence = confidence

    // Create result object
    const result = {
      challengeId: challenge.id,
      challengeNumber: challenge.number,
      expectedGesture: expectedGestureId,
      recognizedGesture: recognizedGestureId,
      isCorrect,
      responseTime,
      confidence,
      timestamp: endTime
    }

    this.sessionResults.push(result)

    this.emit('challengeCompleted', { challenge, result })

    // Save result to backend
    this.saveGameResult(result)

    // Queue result for progress synchronization
    progressSync.queueGameResult(result)

    return result
  }

  /**
   * Handle challenge timeout
   */
  timeoutChallenge() {
    const challenge = this.getCurrentChallenge()
    if (!challenge || challenge.endTime !== null) {
      return
    }

    const endTime = Date.now()
    const responseTime = endTime - challenge.startTime

    challenge.endTime = endTime
    challenge.userResponse = null
    challenge.isCorrect = false
    challenge.responseTime = responseTime
    challenge.confidence = 0

    const result = {
      challengeId: challenge.id,
      challengeNumber: challenge.number,
      expectedGesture: challenge.gesture.id,
      recognizedGesture: null,
      isCorrect: false,
      responseTime,
      confidence: 0,
      timestamp: endTime,
      timedOut: true
    }

    this.sessionResults.push(result)

    this.emit('challengeTimeout', { challenge, result })
    this.saveGameResult(result)
  }

  /**
   * Move to the next challenge
   * @returns {Object|null} Next challenge or null if session complete
   */
  nextChallenge() {
    this.currentChallengeIndex++
    
    if (this.currentChallengeIndex >= this.challenges.length) {
      this.completeSession()
      return null
    }

    const nextChallenge = this.getCurrentChallenge()
    this.emit('challengeChanged', nextChallenge)
    return nextChallenge
  }

  /**
   * Complete the current session
   */
  async completeSession() {
    if (!this.currentSession) return

    this.gameState = 'completed'
    const sessionEndTime = Date.now()
    const totalSessionTime = sessionEndTime - this.sessionStartTime

    // Calculate session metrics
    const metrics = this.calculateSessionMetrics()

    // Update session on backend
    try {
      await gameAPI.updateSession(this.currentSession.id, {
        accuracy: metrics.accuracy,
        reaction_time: metrics.averageResponseTime,
        steadiness: metrics.steadiness
      })
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'updateSession')
      console.error('Failed to update session metrics:', handled.message)
    }

    const sessionSummary = {
      session: this.currentSession,
      results: this.sessionResults,
      metrics,
      totalTime: totalSessionTime,
      completedAt: sessionEndTime
    }

    this.emit('sessionCompleted', sessionSummary)
    this.emit('stateChanged', { state: this.gameState, session: this.currentSession })

    // Queue session data for synchronization
    progressSync.queueSessionData({
      sessionId: this.currentSession.id,
      metrics,
      results: this.sessionResults,
      completedAt: sessionEndTime
    })

    return sessionSummary
  }

  /**
   * Calculate session performance metrics
   * @returns {Object} Performance metrics
   */
  calculateSessionMetrics() {
    if (this.sessionResults.length === 0) {
      return {
        accuracy: 0,
        averageResponseTime: 0,
        steadiness: 0,
        dexterityScore: 0
      }
    }

    const correctAnswers = this.sessionResults.filter(r => r.isCorrect).length
    const accuracy = correctAnswers / this.sessionResults.length

    const responseTimes = this.sessionResults
      .filter(r => r.responseTime && !r.timedOut)
      .map(r => r.responseTime)
    
    const averageResponseTime = responseTimes.length > 0 
      ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length
      : 0

    // Calculate steadiness based on response time consistency
    const responseTimeVariance = responseTimes.length > 1
      ? this.calculateVariance(responseTimes)
      : 0
    
    const steadiness = responseTimes.length > 0
      ? Math.max(0, 1 - (responseTimeVariance / (averageResponseTime * averageResponseTime)))
      : 0

    // Calculate overall dexterity score
    const normalizedResponseTime = Math.max(0, 1 - (averageResponseTime / 30000)) // Normalize to 30s max
    const dexterityScore = 100 * (0.5 * accuracy + 0.3 * normalizedResponseTime + 0.2 * steadiness)

    return {
      accuracy,
      averageResponseTime,
      steadiness,
      dexterityScore,
      totalChallenges: this.sessionResults.length,
      correctAnswers
    }
  }

  /**
   * Calculate variance of an array of numbers
   * @param {Array} numbers - Array of numbers
   * @returns {number} Variance
   */
  calculateVariance(numbers) {
    const mean = numbers.reduce((sum, num) => sum + num, 0) / numbers.length
    const squaredDiffs = numbers.map(num => Math.pow(num - mean, 2))
    return squaredDiffs.reduce((sum, diff) => sum + diff, 0) / numbers.length
  }

  /**
   * Save game result to backend
   * @param {Object} result - Game result
   */
  async saveGameResult(result) {
    try {
      await gameAPI.saveResult({
        session_id: this.currentSession.id,
        question: result.expectedGesture,
        user_answer: result.recognizedGesture || 'timeout',
        correct_answer: result.expectedGesture,
        response_time: result.responseTime
      })
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'saveGameResult')
      console.error('Failed to save game result:', handled.message)
      // Don't throw error to avoid disrupting game flow
    }
  }

  /**
   * Pause the current session
   */
  pauseSession() {
    if (this.gameState === 'active') {
      this.gameState = 'paused'
      this.emit('stateChanged', { state: this.gameState, session: this.currentSession })
    }
  }

  /**
   * Resume the current session
   */
  resumeSession() {
    if (this.gameState === 'paused') {
      this.gameState = 'active'
      this.emit('stateChanged', { state: this.gameState, session: this.currentSession })
    }
  }

  /**
   * End the current session early
   */
  async endSession() {
    if (this.currentSession && this.gameState !== 'completed') {
      await this.completeSession()
    }
  }

  /**
   * Get session progress
   * @returns {Object} Progress information
   */
  getProgress() {
    if (!this.currentSession) {
      return { progress: 0, current: 0, total: 0 }
    }

    return {
      progress: (this.currentChallengeIndex / this.challenges.length) * 100,
      current: this.currentChallengeIndex,
      total: this.challenges.length,
      completed: this.sessionResults.length
    }
  }

  /**
   * Add event listener
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, [])
    }
    this.listeners.get(event).push(callback)
  }

  /**
   * Remove event listener
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   */
  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event)
      const index = callbacks.indexOf(callback)
      if (index > -1) {
        callbacks.splice(index, 1)
      }
    }
  }

  /**
   * Emit event to listeners
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data)
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error)
        }
      })
    }
  }

  /**
   * Reset the session manager
   */
  reset() {
    this.currentSession = null
    this.challenges = []
    this.currentChallengeIndex = 0
    this.sessionStartTime = null
    this.challengeStartTime = null
    this.gameState = 'idle'
    this.sessionResults = []
    this.emit('stateChanged', { state: this.gameState, session: null })
  }

  /**
   * Get current session state
   * @returns {Object} Current state
   */
  getState() {
    return {
      session: this.currentSession,
      gameState: this.gameState,
      currentChallenge: this.getCurrentChallenge(),
      progress: this.getProgress(),
      results: this.sessionResults
    }
  }
}

// Create singleton instance
const gameSessionManager = new GameSessionManager()

export default gameSessionManager