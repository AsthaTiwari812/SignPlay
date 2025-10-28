import mongoose from "mongoose"

const gameResultSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: [true, 'Session ID is required'],
      index: true
    },
    questionData: {
      type: {
        type: String,
        enum: ['gesture_recognition', 'sequence_match', 'speed_challenge', 'accuracy_test'],
        default: 'gesture_recognition'
      },
      prompt: {
        text: String,
        gestureLabel: String,
        imageUrl: String,
        videoUrl: String,
        sequence: [String] // For sequence-based questions
      },
      difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard', 'expert'],
        default: 'medium'
      },
      timeLimit: {
        type: Number, // in milliseconds
        min: 0
      }
    },
    userResponse: {
      answer: mongoose.Schema.Types.Mixed, // Can be number, string, or array
      gestureData: {
        landmarks: [{
          x: Number,
          y: Number,
          z: Number,
          visibility: Number
        }],
        confidence: {
          type: Number,
          min: 0,
          max: 1
        },
        handedness: {
          type: String,
          enum: ['Left', 'Right', 'Both']
        }
      },
      responseTime: {
        type: Number,
        required: [true, 'Response time is required'],
        min: 0
      },
      attempts: {
        type: Number,
        default: 1,
        min: 1
      }
    },
    correctAnswer: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'Correct answer is required']
    },
    evaluation: {
      isCorrect: {
        type: Boolean,
        required: true,
        index: true
      },
      accuracy: {
        type: Number,
        min: 0,
        max: 100
      },
      confidence: {
        type: Number,
        min: 0,
        max: 1
      },
      feedback: String,
      hints: [String]
    },
    scoring: {
      basePoints: {
        type: Number,
        default: 0,
        min: 0
      },
      timeBonus: {
        type: Number,
        default: 0,
        min: 0
      },
      accuracyBonus: {
        type: Number,
        default: 0,
        min: 0
      },
      totalPoints: {
        type: Number,
        default: 0,
        min: 0
      }
    },
    metadata: {
      questionIndex: {
        type: Number,
        min: 0
      },
      totalQuestions: {
        type: Number,
        min: 1
      },
      deviceInfo: {
        userAgent: String,
        screenResolution: String,
        cameraResolution: String
      },
      mlModelVersion: String,
      processingTime: Number // Time taken for ML processing
    },
    // Legacy fields for backward compatibility
    question: {
      type: String,
      get: function() {
        return this.questionData?.prompt?.text || this.questionData?.prompt?.gestureLabel
      }
    },
    userAnswer: {
      type: Number,
      get: function() {
        return typeof this.userResponse?.answer === 'number' ? this.userResponse.answer : null
      }
    },
    isCorrect: {
      type: Boolean,
      get: function() {
        return this.evaluation?.isCorrect
      }
    },
    responseTime: {
      type: Number,
      get: function() {
        return this.userResponse?.responseTime
      }
    }
  },
  { 
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true },
    indexes: [
      { sessionId: 1, createdAt: -1 },
      { sessionId: 1, 'evaluation.isCorrect': 1 },
      { 'evaluation.isCorrect': 1 },
      { 'questionData.type': 1 },
      { 'questionData.difficulty': 1 },
      { 'userResponse.responseTime': 1 },
      { createdAt: -1 }
    ]
  }
)

// Virtual for performance rating
gameResultSchema.virtual('performanceRating').get(function() {
  const accuracy = this.evaluation?.accuracy || 0
  const responseTime = this.userResponse?.responseTime || Infinity
  
  // Rating based on accuracy and speed
  if (accuracy >= 95 && responseTime <= 500) return 'Excellent'
  if (accuracy >= 85 && responseTime <= 1000) return 'Good'
  if (accuracy >= 70 && responseTime <= 2000) return 'Fair'
  return 'Needs Improvement'
})

// Virtual for difficulty points multiplier
gameResultSchema.virtual('difficultyMultiplier').get(function() {
  const difficulty = this.questionData?.difficulty
  switch (difficulty) {
    case 'expert': return 2.0
    case 'hard': return 1.5
    case 'medium': return 1.0
    case 'easy': return 0.8
    default: return 1.0
  }
})

// Pre-save middleware to calculate scoring
gameResultSchema.pre('save', function(next) {
  // Calculate base points
  if (this.evaluation?.isCorrect) {
    this.scoring.basePoints = 100
    
    // Time bonus (faster response = more points)
    const responseTime = this.userResponse?.responseTime || 0
    if (responseTime <= 500) {
      this.scoring.timeBonus = 50
    } else if (responseTime <= 1000) {
      this.scoring.timeBonus = 30
    } else if (responseTime <= 2000) {
      this.scoring.timeBonus = 10
    }
    
    // Accuracy bonus
    const accuracy = this.evaluation?.accuracy || 0
    if (accuracy >= 95) {
      this.scoring.accuracyBonus = 25
    } else if (accuracy >= 85) {
      this.scoring.accuracyBonus = 15
    } else if (accuracy >= 75) {
      this.scoring.accuracyBonus = 5
    }
  }
  
  // Apply difficulty multiplier
  const multiplier = this.difficultyMultiplier
  this.scoring.totalPoints = Math.round(
    (this.scoring.basePoints + this.scoring.timeBonus + this.scoring.accuracyBonus) * multiplier
  )
  
  next()
})

// Static method to get session results
gameResultSchema.statics.getSessionResults = function(sessionId) {
  return this.find({ sessionId })
    .sort({ 'metadata.questionIndex': 1 })
    .populate('sessionId', 'userId sessionType difficulty')
}

// Static method to get user's performance analytics
gameResultSchema.statics.getUserAnalytics = function(userId, days = 30) {
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)
  
  return this.aggregate([
    {
      $lookup: {
        from: 'sessions',
        localField: 'sessionId',
        foreignField: '_id',
        as: 'session'
      }
    },
    {
      $unwind: '$session'
    },
    {
      $match: {
        'session.userId': new mongoose.Types.ObjectId(userId),
        createdAt: { $gte: startDate }
      }
    },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          questionType: '$questionData.type'
        },
        totalQuestions: { $sum: 1 },
        correctAnswers: { $sum: { $cond: ['$evaluation.isCorrect', 1, 0] } },
        avgResponseTime: { $avg: '$userResponse.responseTime' },
        avgAccuracy: { $avg: '$evaluation.accuracy' },
        totalPoints: { $sum: '$scoring.totalPoints' }
      }
    },
    {
      $sort: { '_id.date': 1 }
    }
  ])
}

// Static method to get question type performance
gameResultSchema.statics.getQuestionTypePerformance = function(userId) {
  return this.aggregate([
    {
      $lookup: {
        from: 'sessions',
        localField: 'sessionId',
        foreignField: '_id',
        as: 'session'
      }
    },
    {
      $unwind: '$session'
    },
    {
      $match: {
        'session.userId': new mongoose.Types.ObjectId(userId)
      }
    },
    {
      $group: {
        _id: '$questionData.type',
        totalQuestions: { $sum: 1 },
        correctAnswers: { $sum: { $cond: ['$evaluation.isCorrect', 1, 0] } },
        avgResponseTime: { $avg: '$userResponse.responseTime' },
        avgAccuracy: { $avg: '$evaluation.accuracy' },
        bestResponseTime: { $min: '$userResponse.responseTime' },
        totalPoints: { $sum: '$scoring.totalPoints' }
      }
    },
    {
      $addFields: {
        accuracyRate: { $multiply: [{ $divide: ['$correctAnswers', '$totalQuestions'] }, 100] }
      }
    }
  ])
}

export default mongoose.model("GameResult", gameResultSchema)
