import mongoose from "mongoose"

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, 'User ID is required'],
      index: true
    },
    sessionType: {
      type: String,
      enum: ['practice', 'challenge', 'assessment', 'tutorial'],
      default: 'practice',
      index: true
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'expert'],
      default: 'medium'
    },
    gameMode: {
      type: String,
      enum: ['single_gesture', 'sequence', 'speed_challenge', 'accuracy_test'],
      default: 'single_gesture'
    },
    metrics: {
      accuracy: {
        type: Number,
        min: 0,
        max: 100,
        validate: {
          validator: function(v) {
            return v == null || (v >= 0 && v <= 100)
          },
          message: 'Accuracy must be between 0 and 100'
        }
      },
      reactionTime: {
        type: Number,
        min: 0,
        validate: {
          validator: function(v) {
            return v == null || v >= 0
          },
          message: 'Reaction time must be non-negative'
        }
      },
      steadiness: {
        type: Number,
        min: 0,
        max: 100,
        validate: {
          validator: function(v) {
            return v == null || (v >= 0 && v <= 100)
          },
          message: 'Steadiness must be between 0 and 100'
        }
      },
      dexterityScore: {
        type: Number,
        min: 0,
        max: 100,
        validate: {
          validator: function(v) {
            return v == null || (v >= 0 && v <= 100)
          },
          message: 'Dexterity score must be between 0 and 100'
        }
      },
      totalQuestions: {
        type: Number,
        default: 0,
        min: 0
      },
      correctAnswers: {
        type: Number,
        default: 0,
        min: 0
      },
      averageResponseTime: {
        type: Number,
        min: 0
      },
      gesturesAttempted: [{
        label: String,
        attempts: Number,
        successes: Number,
        averageTime: Number
      }]
    },
    duration: {
      startTime: {
        type: Date,
        default: Date.now
      },
      endTime: Date,
      totalDuration: {
        type: Number, // in milliseconds
        min: 0
      }
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'abandoned', 'paused'],
      default: 'active',
      index: true
    },
    settings: {
      cameraResolution: String,
      handDetectionConfidence: {
        type: Number,
        min: 0,
        max: 1,
        default: 0.5
      },
      gestureConfidenceThreshold: {
        type: Number,
        min: 0,
        max: 1,
        default: 0.7
      }
    },
    environment: {
      userAgent: String,
      screenResolution: String,
      deviceType: {
        type: String,
        enum: ['desktop', 'tablet', 'mobile', 'unknown'],
        default: 'unknown'
      }
    },
    // Legacy fields for backward compatibility
    accuracy: {
      type: Number,
      get: function() {
        return this.metrics?.accuracy
      }
    },
    reactionTime: {
      type: Number,
      get: function() {
        return this.metrics?.reactionTime
      }
    },
    steadiness: {
      type: Number,
      get: function() {
        return this.metrics?.steadiness
      }
    },
    dexterityScore: {
      type: Number,
      get: function() {
        return this.metrics?.dexterityScore
      }
    }
  },
  { 
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true },
    indexes: [
      { userId: 1, createdAt: -1 },
      { userId: 1, 'metrics.dexterityScore': -1 },
      { userId: 1, status: 1 },
      { createdAt: -1 },
      { 'metrics.accuracy': -1 },
      { sessionType: 1, difficulty: 1 }
    ]
  }
)

// Virtual for session completion percentage
sessionSchema.virtual('completionRate').get(function() {
  if (!this.metrics?.totalQuestions || this.metrics.totalQuestions === 0) {
    return 0
  }
  return (this.metrics.correctAnswers / this.metrics.totalQuestions) * 100
})

// Virtual for session grade
sessionSchema.virtual('grade').get(function() {
  const accuracy = this.metrics?.accuracy || 0
  if (accuracy >= 95) return 'A+'
  if (accuracy >= 90) return 'A'
  if (accuracy >= 85) return 'B+'
  if (accuracy >= 80) return 'B'
  if (accuracy >= 75) return 'C+'
  if (accuracy >= 70) return 'C'
  if (accuracy >= 65) return 'D+'
  if (accuracy >= 60) return 'D'
  return 'F'
})

// Pre-save middleware to calculate duration and validate metrics
sessionSchema.pre('save', function(next) {
  // Calculate total duration if session is completed
  if (this.status === 'completed' && this.duration.startTime && this.duration.endTime) {
    this.duration.totalDuration = this.duration.endTime - this.duration.startTime
  }
  
  // Validate that correct answers don't exceed total questions
  if (this.metrics?.correctAnswers > this.metrics?.totalQuestions) {
    return next(new Error('Correct answers cannot exceed total questions'))
  }
  
  // Calculate accuracy if not provided but we have question data
  if (!this.metrics?.accuracy && this.metrics?.totalQuestions > 0) {
    this.metrics.accuracy = (this.metrics.correctAnswers / this.metrics.totalQuestions) * 100
  }
  
  next()
})

// Instance method to complete session
sessionSchema.methods.complete = function(endMetrics = {}) {
  this.status = 'completed'
  this.duration.endTime = new Date()
  
  // Update metrics with final values
  Object.assign(this.metrics, endMetrics)
  
  return this.save()
}

// Instance method to abandon session
sessionSchema.methods.abandon = function() {
  this.status = 'abandoned'
  this.duration.endTime = new Date()
  return this.save()
}

// Static method to get user's recent sessions
sessionSchema.statics.getRecentSessions = function(userId, limit = 10) {
  return this.find({ userId, status: 'completed' })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('userId', 'username profile.firstName profile.lastName')
}

// Static method to get session statistics for a user
sessionSchema.statics.getUserStats = function(userId, days = 30) {
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)
  
  return this.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        status: 'completed',
        createdAt: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: null,
        totalSessions: { $sum: 1 },
        avgAccuracy: { $avg: '$metrics.accuracy' },
        avgReactionTime: { $avg: '$metrics.reactionTime' },
        avgSteadiness: { $avg: '$metrics.steadiness' },
        avgDexterityScore: { $avg: '$metrics.dexterityScore' },
        bestAccuracy: { $max: '$metrics.accuracy' },
        bestReactionTime: { $min: '$metrics.reactionTime' },
        totalQuestions: { $sum: '$metrics.totalQuestions' },
        totalCorrectAnswers: { $sum: '$metrics.correctAnswers' }
      }
    }
  ])
}

export default mongoose.model("Session", sessionSchema)
