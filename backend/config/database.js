import mongoose from "mongoose"
import dotenv from "dotenv"

dotenv.config()

class DatabaseManager {
  constructor() {
    this.connection = null
    this.isConnected = false
    this.retryCount = 0
    this.maxRetries = 5
    this.retryDelay = 1000 // Start with 1 second
    this.maxRetryDelay = 30000 // Max 30 seconds
    
    // Connection configuration
    this.config = {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      minPoolSize: 5,
      maxIdleTimeMS: 30000,
      bufferCommands: false,
      bufferMaxEntries: 0,
      // Additional production optimizations
      heartbeatFrequencyMS: 10000,
      serverSelectionRetryDelayMS: 2000,
      maxStalenessSeconds: 90,
      readPreference: 'primary',
      writeConcern: {
        w: 'majority',
        j: true,
        wtimeout: 10000
      }
    }
    
    this.mongoUri = process.env.MONGODB_URI || "mongodb://localhost:27017/signplay"
    
    // Bind methods to preserve context
    this.connect = this.connect.bind(this)
    this.disconnect = this.disconnect.bind(this)
    this.setupEventHandlers = this.setupEventHandlers.bind(this)
  }

  /**
   * Connect to MongoDB with retry logic and error handling
   */
  async connect() {
    if (this.isConnected) {
      console.log("📊 Already connected to MongoDB")
      return this.connection
    }

    while (this.retryCount < this.maxRetries) {
      try {
        console.log(`🔄 Attempting MongoDB connection (${this.retryCount + 1}/${this.maxRetries})...`)
        
        this.connection = await mongoose.connect(this.mongoUri, this.config)
        this.isConnected = true
        this.retryCount = 0 // Reset retry count on successful connection
        
        console.log("✅ Connected to MongoDB successfully")
        console.log(`📍 Database: ${this.connection.connection.name}`)
        console.log(`🏠 Host: ${this.connection.connection.host}:${this.connection.connection.port}`)
        
        this.setupEventHandlers()
        await this.createIndexes()
        
        return this.connection
      } catch (error) {
        this.retryCount++
        this.isConnected = false
        
        console.error(`❌ MongoDB connection attempt ${this.retryCount}/${this.maxRetries} failed:`, error.message)
        
        if (this.retryCount === this.maxRetries) {
          console.error('💥 Failed to connect to MongoDB after maximum retries')
          throw new Error(`Database connection failed after ${this.maxRetries} attempts: ${error.message}`)
        }
        
        // Exponential backoff with jitter
        const delay = Math.min(
          this.retryDelay * Math.pow(2, this.retryCount - 1) + Math.random() * 1000,
          this.maxRetryDelay
        )
        
        console.log(`⏳ Retrying MongoDB connection in ${Math.round(delay)}ms...`)
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
  }

  /**
   * Set up MongoDB connection event handlers
   */
  setupEventHandlers() {
    const connection = mongoose.connection

    connection.on('error', (err) => {
      console.error('🚨 MongoDB connection error:', err)
      this.isConnected = false
    })

    connection.on('disconnected', () => {
      console.warn('⚠️  MongoDB disconnected. Attempting to reconnect...')
      this.isConnected = false
      
      // Attempt to reconnect after a delay
      setTimeout(() => {
        if (!this.isConnected) {
          this.connect().catch(err => {
            console.error('🔄 Reconnection attempt failed:', err.message)
          })
        }
      }, 5000)
    })

    connection.on('reconnected', () => {
      console.log('🔄 MongoDB reconnected successfully')
      this.isConnected = true
    })

    connection.on('close', () => {
      console.log('🔒 MongoDB connection closed')
      this.isConnected = false
    })

    // Handle application termination
    process.on('SIGINT', this.gracefulShutdown)
    process.on('SIGTERM', this.gracefulShutdown)
  }

  /**
   * Create database indexes for performance optimization
   */
  async createIndexes() {
    try {
      console.log('🔍 Creating database indexes...')
      
      const db = mongoose.connection.db
      
      // User collection indexes
      await db.collection('users').createIndex({ email: 1 }, { unique: true })
      await db.collection('users').createIndex({ username: 1 }, { unique: true })
      await db.collection('users').createIndex({ createdAt: -1 })
      
      // GestureSample collection indexes
      await db.collection('gesturesamples').createIndex({ userId: 1, gestureLabel: 1 })
      await db.collection('gesturesamples').createIndex({ userId: 1, createdAt: -1 })
      await db.collection('gesturesamples').createIndex({ gestureLabel: 1 })
      await db.collection('gesturesamples').createIndex({ 'metadata.quality.score': -1 })
      await db.collection('gesturesamples').createIndex({ captureTimestamp: -1 })
      
      // Session collection indexes
      await db.collection('sessions').createIndex({ userId: 1, createdAt: -1 })
      await db.collection('sessions').createIndex({ userId: 1, dexterityScore: -1 })
      await db.collection('sessions').createIndex({ createdAt: -1 })
      
      // GameResult collection indexes
      await db.collection('gameresults').createIndex({ sessionId: 1 })
      await db.collection('gameresults').createIndex({ sessionId: 1, createdAt: -1 })
      await db.collection('gameresults').createIndex({ isCorrect: 1 })
      
      // Compound indexes for common queries
      await db.collection('sessions').createIndex({ 
        userId: 1, 
        accuracy: -1, 
        createdAt: -1 
      })
      
      await db.collection('gesturesamples').createIndex({ 
        userId: 1, 
        gestureLabel: 1, 
        'metadata.quality.score': -1 
      })
      
      console.log('✅ Database indexes created successfully')
    } catch (error) {
      console.error('❌ Error creating database indexes:', error.message)
      // Don't throw error as this shouldn't prevent app startup
    }
  }

  /**
   * Get database connection status and statistics
   */
  async getConnectionInfo() {
    if (!this.isConnected) {
      return {
        status: 'disconnected',
        readyState: mongoose.connection.readyState
      }
    }

    try {
      const db = mongoose.connection.db
      const admin = db.admin()
      
      // Get database stats
      const dbStats = await db.stats()
      const serverStatus = await admin.serverStatus()
      
      return {
        status: 'connected',
        readyState: mongoose.connection.readyState,
        database: {
          name: mongoose.connection.name,
          host: mongoose.connection.host,
          port: mongoose.connection.port,
          collections: dbStats.collections,
          dataSize: dbStats.dataSize,
          storageSize: dbStats.storageSize,
          indexes: dbStats.indexes,
          indexSize: dbStats.indexSize
        },
        server: {
          version: serverStatus.version,
          uptime: serverStatus.uptime,
          connections: serverStatus.connections
        },
        pool: {
          maxPoolSize: this.config.maxPoolSize,
          minPoolSize: this.config.minPoolSize,
          currentConnections: mongoose.connection.readyState === 1 ? 1 : 0
        }
      }
    } catch (error) {
      console.error('Error getting connection info:', error.message)
      return {
        status: 'connected',
        readyState: mongoose.connection.readyState,
        error: error.message
      }
    }
  }

  /**
   * Perform database health check
   */
  async healthCheck() {
    try {
      if (!this.isConnected) {
        return {
          status: 'unhealthy',
          message: 'Database not connected',
          timestamp: new Date().toISOString()
        }
      }

      // Perform a simple query to test connectivity
      await mongoose.connection.db.admin().ping()
      
      const connectionInfo = await this.getConnectionInfo()
      
      return {
        status: 'healthy',
        message: 'Database connection is healthy',
        timestamp: new Date().toISOString(),
        connection: connectionInfo
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        message: error.message,
        timestamp: new Date().toISOString()
      }
    }
  }

  /**
   * Graceful shutdown handler
   */
  gracefulShutdown = async (signal) => {
    console.log(`\n${signal} received. Closing MongoDB connection...`)
    
    try {
      await this.disconnect()
      console.log('✅ MongoDB connection closed gracefully')
      process.exit(0)
    } catch (error) {
      console.error('❌ Error during graceful shutdown:', error.message)
      process.exit(1)
    }
  }

  /**
   * Disconnect from MongoDB
   */
  async disconnect() {
    if (this.connection) {
      await mongoose.connection.close()
      this.connection = null
      this.isConnected = false
      console.log('🔒 MongoDB connection closed')
    }
  }

  /**
   * Get current connection status
   */
  getStatus() {
    return {
      isConnected: this.isConnected,
      readyState: mongoose.connection.readyState,
      retryCount: this.retryCount,
      maxRetries: this.maxRetries
    }
  }
}

// Create singleton instance
const databaseManager = new DatabaseManager()

export default databaseManager
export { DatabaseManager }