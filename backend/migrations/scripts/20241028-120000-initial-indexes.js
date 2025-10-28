/**
 * Migration: Initial Database Indexes
 * Description: Create initial indexes for performance optimization
 * Created: 2024-10-28T12:00:00.000Z
 */

export const version = '1.0.0'
export const description = 'Create initial database indexes for performance optimization'

/**
 * Run the migration
 * @param {Object} db - MongoDB database instance
 * @param {Object} session - MongoDB session for transactions
 */
export async function up(db, session) {
  console.log('Running migration: Initial Database Indexes')
  
  try {
    // User collection indexes
    console.log('Creating User collection indexes...')
    await db.collection('users').createIndex({ email: 1 }, { unique: true, session })
    await db.collection('users').createIndex({ username: 1 }, { unique: true, session })
    await db.collection('users').createIndex({ createdAt: -1 }, { session })
    await db.collection('users').createIndex({ 'stats.totalSessions': -1 }, { session })
    await db.collection('users').createIndex({ 'stats.bestAccuracy': -1 }, { session })
    await db.collection('users').createIndex({ lastLogin: -1 }, { session })
    await db.collection('users').createIndex({ status: 1 }, { session })
    
    // GestureSample collection indexes
    console.log('Creating GestureSample collection indexes...')
    await db.collection('gesturesamples').createIndex({ userId: 1, gestureLabel: 1 }, { session })
    await db.collection('gesturesamples').createIndex({ userId: 1, createdAt: -1 }, { session })
    await db.collection('gesturesamples').createIndex({ gestureLabel: 1 }, { session })
    await db.collection('gesturesamples').createIndex({ 'metadata.quality.score': -1 }, { session })
    await db.collection('gesturesamples').createIndex({ captureTimestamp: -1 }, { session })
    await db.collection('gesturesamples').createIndex({ 
      userId: 1, 
      gestureLabel: 1, 
      'metadata.quality.score': -1 
    }, { session })
    
    // Session collection indexes
    console.log('Creating Session collection indexes...')
    await db.collection('sessions').createIndex({ userId: 1, createdAt: -1 }, { session })
    await db.collection('sessions').createIndex({ userId: 1, 'metrics.dexterityScore': -1 }, { session })
    await db.collection('sessions').createIndex({ userId: 1, status: 1 }, { session })
    await db.collection('sessions').createIndex({ createdAt: -1 }, { session })
    await db.collection('sessions').createIndex({ 'metrics.accuracy': -1 }, { session })
    await db.collection('sessions').createIndex({ sessionType: 1, difficulty: 1 }, { session })
    await db.collection('sessions').createIndex({ 
      userId: 1, 
      'metrics.accuracy': -1, 
      createdAt: -1 
    }, { session })
    
    // GameResult collection indexes
    console.log('Creating GameResult collection indexes...')
    await db.collection('gameresults').createIndex({ sessionId: 1 }, { session })
    await db.collection('gameresults').createIndex({ sessionId: 1, createdAt: -1 }, { session })
    await db.collection('gameresults').createIndex({ sessionId: 1, 'evaluation.isCorrect': 1 }, { session })
    await db.collection('gameresults').createIndex({ 'evaluation.isCorrect': 1 }, { session })
    await db.collection('gameresults').createIndex({ 'questionData.type': 1 }, { session })
    await db.collection('gameresults').createIndex({ 'questionData.difficulty': 1 }, { session })
    await db.collection('gameresults').createIndex({ 'userResponse.responseTime': 1 }, { session })
    await db.collection('gameresults').createIndex({ createdAt: -1 }, { session })
    
    console.log('✅ All indexes created successfully')
  } catch (error) {
    console.error('❌ Error creating indexes:', error)
    throw error
  }
  
  console.log('Migration completed: Initial Database Indexes')
}

/**
 * Rollback the migration
 * @param {Object} db - MongoDB database instance
 * @param {Object} session - MongoDB session for transactions
 */
export async function down(db, session) {
  console.log('Rolling back migration: Initial Database Indexes')
  
  try {
    // Note: We don't drop unique indexes on email and username as they're critical
    // Only drop performance optimization indexes
    
    console.log('Dropping User collection performance indexes...')
    await db.collection('users').dropIndex({ createdAt: -1 }, { session }).catch(() => {})
    await db.collection('users').dropIndex({ 'stats.totalSessions': -1 }, { session }).catch(() => {})
    await db.collection('users').dropIndex({ 'stats.bestAccuracy': -1 }, { session }).catch(() => {})
    await db.collection('users').dropIndex({ lastLogin: -1 }, { session }).catch(() => {})
    await db.collection('users').dropIndex({ status: 1 }, { session }).catch(() => {})
    
    console.log('Dropping GestureSample collection indexes...')
    await db.collection('gesturesamples').dropIndex({ userId: 1, gestureLabel: 1 }, { session }).catch(() => {})
    await db.collection('gesturesamples').dropIndex({ userId: 1, createdAt: -1 }, { session }).catch(() => {})
    await db.collection('gesturesamples').dropIndex({ gestureLabel: 1 }, { session }).catch(() => {})
    await db.collection('gesturesamples').dropIndex({ 'metadata.quality.score': -1 }, { session }).catch(() => {})
    await db.collection('gesturesamples').dropIndex({ captureTimestamp: -1 }, { session }).catch(() => {})
    
    console.log('Dropping Session collection indexes...')
    await db.collection('sessions').dropIndex({ userId: 1, createdAt: -1 }, { session }).catch(() => {})
    await db.collection('sessions').dropIndex({ userId: 1, 'metrics.dexterityScore': -1 }, { session }).catch(() => {})
    await db.collection('sessions').dropIndex({ userId: 1, status: 1 }, { session }).catch(() => {})
    await db.collection('sessions').dropIndex({ createdAt: -1 }, { session }).catch(() => {})
    await db.collection('sessions').dropIndex({ 'metrics.accuracy': -1 }, { session }).catch(() => {})
    await db.collection('sessions').dropIndex({ sessionType: 1, difficulty: 1 }, { session }).catch(() => {})
    
    console.log('Dropping GameResult collection indexes...')
    await db.collection('gameresults').dropIndex({ sessionId: 1 }, { session }).catch(() => {})
    await db.collection('gameresults').dropIndex({ sessionId: 1, createdAt: -1 }, { session }).catch(() => {})
    await db.collection('gameresults').dropIndex({ sessionId: 1, 'evaluation.isCorrect': 1 }, { session }).catch(() => {})
    await db.collection('gameresults').dropIndex({ 'evaluation.isCorrect': 1 }, { session }).catch(() => {})
    await db.collection('gameresults').dropIndex({ 'questionData.type': 1 }, { session }).catch(() => {})
    await db.collection('gameresults').dropIndex({ 'questionData.difficulty': 1 }, { session }).catch(() => {})
    await db.collection('gameresults').dropIndex({ 'userResponse.responseTime': 1 }, { session }).catch(() => {})
    await db.collection('gameresults').dropIndex({ createdAt: -1 }, { session }).catch(() => {})
    
    console.log('✅ Performance indexes dropped successfully')
  } catch (error) {
    console.error('❌ Error dropping indexes:', error)
    throw error
  }
  
  console.log('Migration rollback completed: Initial Database Indexes')
}