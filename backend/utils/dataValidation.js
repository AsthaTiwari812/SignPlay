import mongoose from "mongoose"
import validator from "validator"

/**
 * Data validation utilities for enhanced schema enforcement
 */
class DataValidator {
  /**
   * Validate user registration data
   */
  static validateUserRegistration(data) {
    const errors = []
    const { username, email, password } = data

    // Username validation
    if (!username) {
      errors.push('Username is required')
    } else {
      if (username.length < 3) {
        errors.push('Username must be at least 3 characters long')
      }
      if (username.length > 30) {
        errors.push('Username cannot exceed 30 characters')
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
        errors.push('Username can only contain letters, numbers, underscores, and hyphens')
      }
    }

    // Email validation
    if (!email) {
      errors.push('Email is required')
    } else if (!validator.isEmail(email)) {
      errors.push('Please provide a valid email address')
    }

    // Password validation
    if (!password) {
      errors.push('Password is required')
    } else {
      if (password.length < 8) {
        errors.push('Password must be at least 8 characters long')
      }
      if (!/(?=.*[a-z])/.test(password)) {
        errors.push('Password must contain at least one lowercase letter')
      }
      if (!/(?=.*[A-Z])/.test(password)) {
        errors.push('Password must contain at least one uppercase letter')
      }
      if (!/(?=.*\d)/.test(password)) {
        errors.push('Password must contain at least one number')
      }
      if (!/(?=.*[@$!%*?&])/.test(password)) {
        errors.push('Password must contain at least one special character (@$!%*?&)')
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  /**
   * Validate gesture sample data
   */
  static validateGestureSample(data) {
    const errors = []
    const { gestureLabel, hands, metadata } = data

    // Gesture label validation
    if (!gestureLabel) {
      errors.push('Gesture label is required')
    } else {
      if (typeof gestureLabel !== 'string') {
        errors.push('Gesture label must be a string')
      }
      if (gestureLabel.length < 1 || gestureLabel.length > 50) {
        errors.push('Gesture label must be between 1 and 50 characters')
      }
    }

    // Hands data validation
    if (!hands || !Array.isArray(hands)) {
      errors.push('Hands data must be an array')
    } else {
      if (hands.length === 0) {
        errors.push('At least one hand must be detected')
      }
      if (hands.length > 2) {
        errors.push('Maximum of 2 hands can be processed')
      }

      hands.forEach((hand, index) => {
        if (!hand.handedness || !['Left', 'Right'].includes(hand.handedness)) {
          errors.push(`Hand ${index + 1}: Invalid handedness (must be 'Left' or 'Right')`)
        }
        
        if (typeof hand.confidence !== 'number' || hand.confidence < 0 || hand.confidence > 1) {
          errors.push(`Hand ${index + 1}: Confidence must be a number between 0 and 1`)
        }

        if (!hand.landmarks || !hand.landmarks.raw || !Array.isArray(hand.landmarks.raw)) {
          errors.push(`Hand ${index + 1}: Raw landmarks must be an array`)
        } else if (hand.landmarks.raw.length !== 21) {
          errors.push(`Hand ${index + 1}: Must have exactly 21 landmarks`)
        } else {
          hand.landmarks.raw.forEach((landmark, lIndex) => {
            if (typeof landmark.x !== 'number' || typeof landmark.y !== 'number' || typeof landmark.z !== 'number') {
              errors.push(`Hand ${index + 1}, Landmark ${lIndex}: x, y, z must be numbers`)
            }
          })
        }
      })
    }

    // Metadata validation
    if (metadata) {
      if (metadata.quality && typeof metadata.quality.score === 'number') {
        if (metadata.quality.score < 0 || metadata.quality.score > 100) {
          errors.push('Quality score must be between 0 and 100')
        }
      }
      
      if (metadata.handCount && (typeof metadata.handCount !== 'number' || metadata.handCount < 0 || metadata.handCount > 2)) {
        errors.push('Hand count must be a number between 0 and 2')
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  /**
   * Validate session data
   */
  static validateSession(data) {
    const errors = []
    const { sessionType, difficulty, gameMode, metrics } = data

    // Session type validation
    if (sessionType && !['practice', 'challenge', 'assessment', 'tutorial'].includes(sessionType)) {
      errors.push('Invalid session type')
    }

    // Difficulty validation
    if (difficulty && !['easy', 'medium', 'hard', 'expert'].includes(difficulty)) {
      errors.push('Invalid difficulty level')
    }

    // Game mode validation
    if (gameMode && !['single_gesture', 'sequence', 'speed_challenge', 'accuracy_test'].includes(gameMode)) {
      errors.push('Invalid game mode')
    }

    // Metrics validation
    if (metrics) {
      if (metrics.accuracy !== undefined) {
        if (typeof metrics.accuracy !== 'number' || metrics.accuracy < 0 || metrics.accuracy > 100) {
          errors.push('Accuracy must be a number between 0 and 100')
        }
      }

      if (metrics.reactionTime !== undefined) {
        if (typeof metrics.reactionTime !== 'number' || metrics.reactionTime < 0) {
          errors.push('Reaction time must be a non-negative number')
        }
      }

      if (metrics.steadiness !== undefined) {
        if (typeof metrics.steadiness !== 'number' || metrics.steadiness < 0 || metrics.steadiness > 100) {
          errors.push('Steadiness must be a number between 0 and 100')
        }
      }

      if (metrics.dexterityScore !== undefined) {
        if (typeof metrics.dexterityScore !== 'number' || metrics.dexterityScore < 0 || metrics.dexterityScore > 100) {
          errors.push('Dexterity score must be a number between 0 and 100')
        }
      }

      if (metrics.totalQuestions !== undefined) {
        if (typeof metrics.totalQuestions !== 'number' || metrics.totalQuestions < 0) {
          errors.push('Total questions must be a non-negative number')
        }
      }

      if (metrics.correctAnswers !== undefined) {
        if (typeof metrics.correctAnswers !== 'number' || metrics.correctAnswers < 0) {
          errors.push('Correct answers must be a non-negative number')
        }
        
        if (metrics.totalQuestions !== undefined && metrics.correctAnswers > metrics.totalQuestions) {
          errors.push('Correct answers cannot exceed total questions')
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  /**
   * Validate game result data
   */
  static validateGameResult(data) {
    const errors = []
    const { sessionId, questionData, userResponse, correctAnswer, evaluation } = data

    // Session ID validation
    if (!sessionId) {
      errors.push('Session ID is required')
    } else if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      errors.push('Invalid session ID format')
    }

    // Question data validation
    if (!questionData) {
      errors.push('Question data is required')
    } else {
      if (questionData.type && !['gesture_recognition', 'sequence_match', 'speed_challenge', 'accuracy_test'].includes(questionData.type)) {
        errors.push('Invalid question type')
      }

      if (questionData.difficulty && !['easy', 'medium', 'hard', 'expert'].includes(questionData.difficulty)) {
        errors.push('Invalid question difficulty')
      }

      if (questionData.timeLimit !== undefined && (typeof questionData.timeLimit !== 'number' || questionData.timeLimit < 0)) {
        errors.push('Time limit must be a non-negative number')
      }
    }

    // User response validation
    if (!userResponse) {
      errors.push('User response is required')
    } else {
      if (typeof userResponse.responseTime !== 'number' || userResponse.responseTime < 0) {
        errors.push('Response time must be a non-negative number')
      }

      if (userResponse.attempts !== undefined && (typeof userResponse.attempts !== 'number' || userResponse.attempts < 1)) {
        errors.push('Attempts must be a positive number')
      }

      if (userResponse.gestureData) {
        if (userResponse.gestureData.confidence !== undefined) {
          if (typeof userResponse.gestureData.confidence !== 'number' || 
              userResponse.gestureData.confidence < 0 || 
              userResponse.gestureData.confidence > 1) {
            errors.push('Gesture confidence must be between 0 and 1')
          }
        }

        if (userResponse.gestureData.handedness && 
            !['Left', 'Right', 'Both'].includes(userResponse.gestureData.handedness)) {
          errors.push('Invalid handedness value')
        }
      }
    }

    // Correct answer validation
    if (correctAnswer === undefined || correctAnswer === null) {
      errors.push('Correct answer is required')
    }

    // Evaluation validation
    if (evaluation) {
      if (typeof evaluation.isCorrect !== 'boolean') {
        errors.push('isCorrect must be a boolean value')
      }

      if (evaluation.accuracy !== undefined) {
        if (typeof evaluation.accuracy !== 'number' || evaluation.accuracy < 0 || evaluation.accuracy > 100) {
          errors.push('Evaluation accuracy must be between 0 and 100')
        }
      }

      if (evaluation.confidence !== undefined) {
        if (typeof evaluation.confidence !== 'number' || evaluation.confidence < 0 || evaluation.confidence > 1) {
          errors.push('Evaluation confidence must be between 0 and 1')
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  /**
   * Sanitize user input to prevent injection attacks
   */
  static sanitizeInput(input) {
    if (typeof input === 'string') {
      return validator.escape(input.trim())
    }
    return input
  }

  /**
   * Validate ObjectId format
   */
  static isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id)
  }

  /**
   * Validate pagination parameters
   */
  static validatePagination(limit, offset) {
    const errors = []
    
    const parsedLimit = parseInt(limit)
    const parsedOffset = parseInt(offset)

    if (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 1000) {
      errors.push('Limit must be a number between 1 and 1000')
    }

    if (isNaN(parsedOffset) || parsedOffset < 0) {
      errors.push('Offset must be a non-negative number')
    }

    return {
      isValid: errors.length === 0,
      errors,
      limit: parsedLimit,
      offset: parsedOffset
    }
  }

  /**
   * Validate date range parameters
   */
  static validateDateRange(startDate, endDate) {
    const errors = []
    
    let start = null
    let end = null

    if (startDate) {
      start = new Date(startDate)
      if (isNaN(start.getTime())) {
        errors.push('Invalid start date format')
      }
    }

    if (endDate) {
      end = new Date(endDate)
      if (isNaN(end.getTime())) {
        errors.push('Invalid end date format')
      }
    }

    if (start && end && start > end) {
      errors.push('Start date cannot be after end date')
    }

    return {
      isValid: errors.length === 0,
      errors,
      startDate: start,
      endDate: end
    }
  }
}

export default DataValidator