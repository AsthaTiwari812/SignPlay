import mongoose from "mongoose"

// Enhanced gesture sample schema with detailed hand data
const gestureSampleSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    gestureLabel: {
      type: String,
      required: true,
      index: true // Add index for faster queries
    },
    hands: [{
      handedness: {
        type: String,
        enum: ['Left', 'Right'],
        required: true
      },
      confidence: {
        type: Number,
        min: 0,
        max: 1,
        required: true
      },
      landmarks: {
        raw: [{
          x: { type: Number, required: true },
          y: { type: Number, required: true },
          z: { type: Number, required: true },
          visibility: { type: Number, default: 1.0 }
        }],
        normalized: [{
          x: { type: Number, required: true },
          y: { type: Number, required: true },
          z: { type: Number, required: true },
          visibility: { type: Number, default: 1.0 }
        }],
        boundingBox: {
          x: Number,
          y: Number,
          width: Number,
          height: Number
        },
        center: {
          x: Number,
          y: Number
        }
      },
      features: {
        coordinates: [Number],
        fingerTips: [{
          x: Number,
          y: Number,
          z: Number,
          visibility: Number
        }],
        fingerBases: [{
          x: Number,
          y: Number,
          z: Number,
          visibility: Number
        }],
        palm: [{
          x: Number,
          y: Number,
          z: Number,
          visibility: Number
        }],
        distances: [Number],
        angles: [Number]
      }
    }],
    metadata: {
      imageWidth: Number,
      imageHeight: Number,
      handCount: {
        type: Number,
        min: 0,
        max: 2
      },
      quality: {
        score: {
          type: Number,
          min: 0,
          max: 100
        },
        maxScore: {
          type: Number,
          default: 100
        },
        issues: [String],
        isValid: Boolean
      }
    },
    captureTimestamp: {
      type: Number,
      default: Date.now
    },
    // Legacy field for backward compatibility
    landmarks: {
      type: Array,
      default: []
    }
  },
  { 
    timestamps: true,
    // Add indexes for common queries
    indexes: [
      { userId: 1, gestureLabel: 1 },
      { userId: 1, createdAt: -1 },
      { 'metadata.quality.score': -1 }
    ]
  }
)

// Add virtual for backward compatibility
gestureSampleSchema.virtual('gesture_label').get(function() {
  return this.gestureLabel
})

// Pre-save middleware to populate legacy landmarks field
gestureSampleSchema.pre('save', function(next) {
  if (this.hands && this.hands.length > 0) {
    // Use the first hand's raw landmarks for legacy compatibility
    this.landmarks = this.hands[0].landmarks.raw || []
  }
  next()
})

export default mongoose.model("GestureSample", gestureSampleSchema)
