import mongoose from "mongoose"
import bcrypt from "bcryptjs"
import databaseManager from "../config/database.js"
import User from "../models/User.js"
import GestureSample from "../models/GestureSample.js"
import Session from "../models/Session.js"
import GameResult from "../models/GameResult.js"

/**
 * Data Seeder - Populates database with sample data for development and testing
 */
class DataSeeder {
  constructor() {
    this.seedData = {
      users: [],
      gestureSamples: [],
      sessions: [],
      gameResults: []
    }
  }

  /**
   * Generate sample users
   */
  generateSampleUsers() {
    const users = [
      {
        username: 'demo_user',
        email: 'demo@signplay.app',
        password: 'DemoPassword123!',
        profile: {
          firstName: 'Demo',
          lastName: 'User',
          bio: 'Demo user for testing SignPlay features',
          preferences: {
            theme: 'light',
            language: 'en',
            notifications: {
              email: true,
              achievements: true,
              reminders: true
            }
          }
        },
        stats: {
          totalSessions: 25,
          totalGestures: 150,
          bestAccuracy: 92.5,
          bestReactionTime: 450,
          currentStreak: 5,
          longestStreak: 12,
          lastActiveDate: new Date()
        },
        status: 'active',
        emailVerified: true
      },
      {
        username: 'test_learner',
        email: 'learner@signplay.app',
        password: 'LearnerPass123!',
        profile: {
          firstName: 'Test',
          lastName: 'Learner',
          bio: 'Beginner learning sign language',
          preferences: {
            theme: 'dark',
            language: 'en',
            notifications: {
              email: true,
              achievements: true,
              reminders: false
            }
          }
        },
        stats: {
          totalSessions: 8,
          totalGestures: 45,
          bestAccuracy: 78.3,
          bestReactionTime: 850,
          currentStreak: 2,
          longestStreak: 4,
          lastActiveDate: new Date(Date.now() - 24 * 60 * 60 * 1000) // Yesterday
        },
        status: 'active',
        emailVerified: true
      },
      {
        username: 'advanced_signer',
        email: 'advanced@signplay.app',
        password: 'AdvancedSign123!',
        profile: {
          firstName: 'Advanced',
          lastName: 'Signer',
          bio: 'Experienced sign language practitioner',
          preferences: {
            theme: 'system',
            language: 'en',
            notifications: {
              email: false,
              achievements: true,
              reminders: false
            }
          }
        },
        stats: {
          totalSessions: 156,
          totalGestures: 890,
          bestAccuracy: 98.7,
          bestReactionTime: 280,
          currentStreak: 23,
          longestStreak: 45,
          lastActiveDate: new Date()
        },
        status: 'active',
        emailVerified: true
      }
    ]

    return users
  }

  /**
   * Generate sample gesture data
   */
  generateSampleGestures(userId) {
    const gestureLabels = [
      'hello', 'goodbye', 'thank_you', 'please', 'yes', 'no',
      'water', 'food', 'help', 'sorry', 'love', 'family',
      'friend', 'work', 'home', 'school', 'happy', 'sad'
    ]

    const gestures = []

    gestureLabels.forEach(label => {
      // Generate 3-8 samples per gesture
      const sampleCount = Math.floor(Math.random() * 6) + 3
      
      for (let i = 0; i < sampleCount; i++) {
        gestures.push({
          userId,
          gestureLabel: label,
          hands: [{
            handedness: Math.random() > 0.5 ? 'Right' : 'Left',
            confidence: 0.8 + Math.random() * 0.2,
            landmarks: {
              raw: this.generateLandmarkData(),
              normalized: this.generateLandmarkData(true),
              boundingBox: {
                x: Math.random() * 100,
                y: Math.random() * 100,
                width: 150 + Math.random() * 100,
                height: 200 + Math.random() * 100
              },
              center: {
                x: Math.random() * 640,
                y: Math.random() * 480
              }
            },
            features: {
              coordinates: Array.from({ length: 63 }, () => Math.random()),
              fingerTips: Array.from({ length: 5 }, () => ({
                x: Math.random(),
                y: Math.random(),
                z: Math.random() * 0.1,
                visibility: 0.9 + Math.random() * 0.1
              })),
              distances: Array.from({ length: 10 }, () => Math.random() * 0.5),
              angles: Array.from({ length: 15 }, () => Math.random() * Math.PI * 2)
            }
          }],
          metadata: {
            imageWidth: 640,
            imageHeight: 480,
            handCount: 1,
            quality: {
              score: 60 + Math.random() * 40,
              maxScore: 100,
              issues: Math.random() > 0.8 ? ['low_lighting'] : [],
              isValid: true
            }
          },
          captureTimestamp: Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000 // Last 30 days
        })
      }
    })

    return gestures
  }

  /**
   * Generate landmark data (21 points for MediaPipe Hands)
   */
  generateLandmarkData(normalized = false) {
    const landmarks = []
    const scale = normalized ? 1 : 640 // Assume 640px width for raw coordinates
    
    for (let i = 0; i < 21; i++) {
      landmarks.push({
        x: Math.random() * scale,
        y: Math.random() * (normalized ? 1 : 480), // 480px height for raw
        z: Math.random() * (normalized ? 0.1 : 50),
        visibility: 0.8 + Math.random() * 0.2
      })
    }
    
    return landmarks
  }

  /**
   * Generate sample sessions
   */
  generateSampleSessions(userId, count = 10) {
    const sessions = []
    const sessionTypes = ['practice', 'challenge', 'assessment', 'tutorial']
    const difficulties = ['easy', 'medium', 'hard', 'expert']
    const gameModes = ['single_gesture', 'sequence', 'speed_challenge', 'accuracy_test']

    for (let i = 0; i < count; i++) {
      const accuracy = 50 + Math.random() * 50 // 50-100%
      const reactionTime = 300 + Math.random() * 1200 // 300-1500ms
      const steadiness = 60 + Math.random() * 40 // 60-100%
      const totalQuestions = 5 + Math.floor(Math.random() * 15) // 5-20 questions
      const correctAnswers = Math.floor(totalQuestions * (accuracy / 100))

      const session = {
        userId,
        sessionType: sessionTypes[Math.floor(Math.random() * sessionTypes.length)],
        difficulty: difficulties[Math.floor(Math.random() * difficulties.length)],
        gameMode: gameModes[Math.floor(Math.random() * gameModes.length)],
        metrics: {
          accuracy,
          reactionTime,
          steadiness,
          dexterityScore: (accuracy * 0.5 + (2000 - reactionTime) / 2000 * 100 * 0.3 + steadiness * 0.2),
          totalQuestions,
          correctAnswers,
          averageResponseTime: reactionTime + (Math.random() - 0.5) * 200
        },
        duration: {
          startTime: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
          endTime: null,
          totalDuration: 60000 + Math.random() * 300000 // 1-6 minutes
        },
        status: 'completed',
        settings: {
          handDetectionConfidence: 0.5,
          gestureConfidenceThreshold: 0.7
        },
        environment: {
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          screenResolution: '1920x1080',
          deviceType: 'desktop'
        }
      }

      session.duration.endTime = new Date(session.duration.startTime.getTime() + session.duration.totalDuration)
      sessions.push(session)
    }

    return sessions
  }

  /**
   * Generate sample game results for a session
   */
  generateSampleGameResults(sessionId, questionCount = 10) {
    const results = []
    const questionTypes = ['gesture_recognition', 'sequence_match', 'speed_challenge']
    const gestureLabels = ['hello', 'goodbye', 'thank_you', 'please', 'yes', 'no']

    for (let i = 0; i < questionCount; i++) {
      const isCorrect = Math.random() > 0.3 // 70% correct rate
      const responseTime = 400 + Math.random() * 1000
      const gestureLabel = gestureLabels[Math.floor(Math.random() * gestureLabels.length)]

      results.push({
        sessionId,
        questionData: {
          type: questionTypes[Math.floor(Math.random() * questionTypes.length)],
          prompt: {
            text: `Show the sign for "${gestureLabel}"`,
            gestureLabel,
            imageUrl: `/images/gestures/${gestureLabel}.jpg`
          },
          difficulty: 'medium',
          timeLimit: 5000
        },
        userResponse: {
          answer: gestureLabel,
          gestureData: {
            landmarks: this.generateLandmarkData(),
            confidence: 0.7 + Math.random() * 0.3,
            handedness: 'Right'
          },
          responseTime,
          attempts: 1
        },
        correctAnswer: gestureLabel,
        evaluation: {
          isCorrect,
          accuracy: isCorrect ? 85 + Math.random() * 15 : 30 + Math.random() * 40,
          confidence: 0.8 + Math.random() * 0.2,
          feedback: isCorrect ? 'Great job!' : 'Try again, focus on hand position'
        },
        scoring: {
          basePoints: isCorrect ? 100 : 0,
          timeBonus: responseTime < 1000 ? 25 : 0,
          accuracyBonus: isCorrect ? 15 : 0,
          totalPoints: 0 // Will be calculated by pre-save middleware
        },
        metadata: {
          questionIndex: i,
          totalQuestions: questionCount,
          deviceInfo: {
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            screenResolution: '1920x1080',
            cameraResolution: '640x480'
          },
          mlModelVersion: '1.0.0',
          processingTime: 50 + Math.random() * 100
        }
      })
    }

    return results
  }

  /**
   * Seed users
   */
  async seedUsers() {
    console.log('🌱 Seeding users...')
    
    const sampleUsers = this.generateSampleUsers()
    const createdUsers = []

    for (const userData of sampleUsers) {
      // Check if user already exists
      const existingUser = await User.findOne({ 
        $or: [{ email: userData.email }, { username: userData.username }] 
      })

      if (existingUser) {
        console.log(`   ⚠️  User ${userData.username} already exists, skipping`)
        createdUsers.push(existingUser)
        continue
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(userData.password, 12)
      userData.password = hashedPassword

      // Create user
      const user = new User(userData)
      await user.save()
      
      console.log(`   ✅ Created user: ${userData.username}`)
      createdUsers.push(user)
    }

    this.seedData.users = createdUsers
    return createdUsers
  }

  /**
   * Seed gesture samples
   */
  async seedGestureSamples() {
    console.log('🌱 Seeding gesture samples...')
    
    const createdGestures = []

    for (const user of this.seedData.users) {
      const gestures = this.generateSampleGestures(user._id)
      
      for (const gestureData of gestures) {
        const gesture = new GestureSample(gestureData)
        await gesture.save()
        createdGestures.push(gesture)
      }
      
      console.log(`   ✅ Created ${gestures.length} gesture samples for ${user.username}`)
    }

    this.seedData.gestureSamples = createdGestures
    return createdGestures
  }

  /**
   * Seed sessions
   */
  async seedSessions() {
    console.log('🌱 Seeding sessions...')
    
    const createdSessions = []

    for (const user of this.seedData.users) {
      const sessionCount = user.stats.totalSessions || 10
      const sessions = this.generateSampleSessions(user._id, sessionCount)
      
      for (const sessionData of sessions) {
        const session = new Session(sessionData)
        await session.save()
        createdSessions.push(session)
      }
      
      console.log(`   ✅ Created ${sessions.length} sessions for ${user.username}`)
    }

    this.seedData.sessions = createdSessions
    return createdSessions
  }

  /**
   * Seed game results
   */
  async seedGameResults() {
    console.log('🌱 Seeding game results...')
    
    const createdResults = []

    for (const session of this.seedData.sessions) {
      const questionCount = session.metrics.totalQuestions || 10
      const results = this.generateSampleGameResults(session._id, questionCount)
      
      for (const resultData of results) {
        const result = new GameResult(resultData)
        await result.save()
        createdResults.push(result)
      }
    }
    
    console.log(`   ✅ Created ${createdResults.length} game results`)
    this.seedData.gameResults = createdResults
    return createdResults
  }

  /**
   * Run all seeders
   */
  async seedAll() {
    console.log('🌱 Starting database seeding...')
    
    try {
      await this.seedUsers()
      await this.seedGestureSamples()
      await this.seedSessions()
      await this.seedGameResults()
      
      console.log('🎉 Database seeding completed successfully!')
      console.log(`   Users: ${this.seedData.users.length}`)
      console.log(`   Gesture Samples: ${this.seedData.gestureSamples.length}`)
      console.log(`   Sessions: ${this.seedData.sessions.length}`)
      console.log(`   Game Results: ${this.seedData.gameResults.length}`)
      
      return this.seedData
    } catch (error) {
      console.error('💥 Database seeding failed:', error)
      throw error
    }
  }

  /**
   * Clear all seeded data
   */
  async clearAll() {
    console.log('🧹 Clearing all seeded data...')
    
    try {
      await GameResult.deleteMany({})
      await Session.deleteMany({})
      await GestureSample.deleteMany({})
      await User.deleteMany({})
      
      console.log('✅ All seeded data cleared')
    } catch (error) {
      console.error('❌ Error clearing seeded data:', error)
      throw error
    }
  }

  /**
   * Clear and reseed
   */
  async reseed() {
    await this.clearAll()
    return await this.seedAll()
  }
}

// CLI interface for data seeder
if (import.meta.url === `file://${process.argv[1]}`) {
  const command = process.argv[2]
  const seeder = new DataSeeder()
  
  // Connect to database
  await databaseManager.connect()
  
  try {
    switch (command) {
      case 'seed':
        await seeder.seedAll()
        break
        
      case 'clear':
        await seeder.clearAll()
        break
        
      case 'reseed':
        await seeder.reseed()
        break
        
      case 'users':
        await seeder.seedUsers()
        break
        
      case 'gestures':
        await seeder.seedUsers()
        await seeder.seedGestureSamples()
        break
        
      case 'sessions':
        await seeder.seedUsers()
        await seeder.seedSessions()
        break
        
      default:
        console.log('Usage:')
        console.log('  node dataSeeder.js seed      - Seed all data')
        console.log('  node dataSeeder.js clear     - Clear all data')
        console.log('  node dataSeeder.js reseed    - Clear and reseed all data')
        console.log('  node dataSeeder.js users     - Seed only users')
        console.log('  node dataSeeder.js gestures  - Seed users and gestures')
        console.log('  node dataSeeder.js sessions  - Seed users and sessions')
    }
  } catch (error) {
    console.error('💥 Seeder command failed:', error)
    process.exit(1)
  } finally {
    await databaseManager.disconnect()
  }
}

export default DataSeeder