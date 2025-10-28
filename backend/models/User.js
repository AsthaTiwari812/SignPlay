import mongoose from "mongoose"
import validator from "validator"

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters long'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
      match: [/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and hyphens'],
      index: true
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: validator.isEmail,
        message: 'Please provide a valid email address'
      },
      index: true
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters long'],
      select: false // Don't include password in queries by default
    },
    profile: {
      firstName: {
        type: String,
        trim: true,
        maxlength: [50, 'First name cannot exceed 50 characters']
      },
      lastName: {
        type: String,
        trim: true,
        maxlength: [50, 'Last name cannot exceed 50 characters']
      },
      avatar: {
        type: String,
        validate: {
          validator: function(v) {
            return !v || validator.isURL(v)
          },
          message: 'Avatar must be a valid URL'
        }
      },
      bio: {
        type: String,
        maxlength: [500, 'Bio cannot exceed 500 characters']
      },
      preferences: {
        theme: {
          type: String,
          enum: ['light', 'dark', 'system'],
          default: 'system'
        },
        language: {
          type: String,
          default: 'en',
          match: [/^[a-z]{2}$/, 'Language must be a 2-letter ISO code']
        },
        notifications: {
          email: {
            type: Boolean,
            default: true
          },
          achievements: {
            type: Boolean,
            default: true
          },
          reminders: {
            type: Boolean,
            default: false
          }
        }
      }
    },
    stats: {
      totalSessions: {
        type: Number,
        default: 0,
        min: 0
      },
      totalGestures: {
        type: Number,
        default: 0,
        min: 0
      },
      bestAccuracy: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
      },
      bestReactionTime: {
        type: Number,
        default: null,
        min: 0
      },
      currentStreak: {
        type: Number,
        default: 0,
        min: 0
      },
      longestStreak: {
        type: Number,
        default: 0,
        min: 0
      },
      lastActiveDate: {
        type: Date,
        default: Date.now
      }
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended'],
      default: 'active'
    },
    lastLogin: {
      type: Date,
      default: Date.now
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    emailVerificationToken: {
      type: String,
      select: false
    },
    passwordResetToken: {
      type: String,
      select: false
    },
    passwordResetExpires: {
      type: Date,
      select: false
    }
  },
  { 
    timestamps: true,
    // Add indexes for performance
    indexes: [
      { email: 1 },
      { username: 1 },
      { createdAt: -1 },
      { 'stats.totalSessions': -1 },
      { 'stats.bestAccuracy': -1 },
      { lastLogin: -1 }
    ]
  }
)

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  if (this.profile?.firstName && this.profile?.lastName) {
    return `${this.profile.firstName} ${this.profile.lastName}`
  }
  return this.username
})

// Virtual for user level based on total sessions
userSchema.virtual('level').get(function() {
  const sessions = this.stats?.totalSessions || 0
  if (sessions >= 500) return 'Expert'
  if (sessions >= 100) return 'Advanced'
  if (sessions >= 25) return 'Intermediate'
  if (sessions >= 5) return 'Beginner'
  return 'Novice'
})

// Pre-save middleware to update stats
userSchema.pre('save', function(next) {
  // Update lastActiveDate when user is modified
  if (this.isModified() && !this.isModified('lastActiveDate')) {
    this.stats.lastActiveDate = new Date()
  }
  next()
})

// Instance method to update last login
userSchema.methods.updateLastLogin = function() {
  this.lastLogin = new Date()
  return this.save()
}

// Instance method to increment session count
userSchema.methods.incrementSessionCount = function() {
  this.stats.totalSessions += 1
  this.stats.lastActiveDate = new Date()
  return this.save()
}

// Instance method to update best scores
userSchema.methods.updateBestScores = function(accuracy, reactionTime) {
  let updated = false
  
  if (accuracy > this.stats.bestAccuracy) {
    this.stats.bestAccuracy = accuracy
    updated = true
  }
  
  if (!this.stats.bestReactionTime || reactionTime < this.stats.bestReactionTime) {
    this.stats.bestReactionTime = reactionTime
    updated = true
  }
  
  if (updated) {
    this.stats.lastActiveDate = new Date()
    return this.save()
  }
  
  return Promise.resolve(this)
}

// Static method to find active users
userSchema.statics.findActive = function() {
  return this.find({ status: 'active' })
}

// Static method to get user leaderboard
userSchema.statics.getLeaderboard = function(limit = 10) {
  return this.find({ status: 'active' })
    .sort({ 'stats.bestAccuracy': -1, 'stats.totalSessions': -1 })
    .limit(limit)
    .select('username profile.firstName profile.lastName stats')
}

export default mongoose.model("User", userSchema)
