/**
 * Migration: User Stats Migration
 * Description: Add stats fields to existing users and calculate initial values
 * Created: 2024-10-28T12:00:01.000Z
 */

export const version = '1.0.0'
export const description = 'Add stats fields to existing users and calculate initial values'

/**
 * Run the migration
 * @param {Object} db - MongoDB database instance
 * @param {Object} session - MongoDB session for transactions
 */
export async function up(db, session) {
  console.log('Running migration: User Stats Migration')
  
  try {
    // Add default stats structure to users who don't have it
    console.log('Adding default stats structure to users...')
    await db.collection('users').updateMany(
      { stats: { $exists: false } },
      {
        $set: {
          stats: {
            totalSessions: 0,
            totalGestures: 0,
            bestAccuracy: 0,
            bestReactionTime: null,
            currentStreak: 0,
            longestStreak: 0,
            lastActiveDate: new Date()
          }
        }
      },
      { session }
    )
    
    // Calculate actual stats for existing users
    console.log('Calculating stats for existing users...')
    const users = await db.collection('users').find({}, { session }).toArray()
    
    for (const user of users) {
      console.log(`Calculating stats for user: ${user.username}`)
      
      // Count total sessions
      const totalSessions = await db.collection('sessions').countDocuments(
        { userId: user._id },
        { session }
      )
      
      // Count total gestures
      const totalGestures = await db.collection('gesturesamples').countDocuments(
        { userId: user._id },
        { session }
      )
      
      // Find best accuracy and reaction time
      const bestSession = await db.collection('sessions').findOne(
        { 
          userId: user._id,
          'metrics.accuracy': { $exists: true },
          'metrics.reactionTime': { $exists: true }
        },
        { 
          sort: { 'metrics.accuracy': -1 },
          session 
        }
      )
      
      const bestReactionTimeSession = await db.collection('sessions').findOne(
        { 
          userId: user._id,
          'metrics.reactionTime': { $exists: true, $gt: 0 }
        },
        { 
          sort: { 'metrics.reactionTime': 1 },
          session 
        }
      )
      
      // Calculate current streak (simplified - just check if user was active in last 2 days)
      const twoDaysAgo = new Date()
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)
      
      const recentSession = await db.collection('sessions').findOne(
        { 
          userId: user._id,
          createdAt: { $gte: twoDaysAgo }
        },
        { session }
      )
      
      const currentStreak = recentSession ? 1 : 0
      
      // Update user stats
      await db.collection('users').updateOne(
        { _id: user._id },
        {
          $set: {
            'stats.totalSessions': totalSessions,
            'stats.totalGestures': totalGestures,
            'stats.bestAccuracy': bestSession?.metrics?.accuracy || 0,
            'stats.bestReactionTime': bestReactionTimeSession?.metrics?.reactionTime || null,
            'stats.currentStreak': currentStreak,
            'stats.longestStreak': currentStreak,
            'stats.lastActiveDate': user.lastLogin || user.createdAt || new Date()
          }
        },
        { session }
      )
    }
    
    console.log(`✅ Stats calculated for ${users.length} users`)
  } catch (error) {
    console.error('❌ Error migrating user stats:', error)
    throw error
  }
  
  console.log('Migration completed: User Stats Migration')
}

/**
 * Rollback the migration
 * @param {Object} db - MongoDB database instance
 * @param {Object} session - MongoDB session for transactions
 */
export async function down(db, session) {
  console.log('Rolling back migration: User Stats Migration')
  
  try {
    // Remove stats field from all users
    console.log('Removing stats field from users...')
    await db.collection('users').updateMany(
      {},
      { $unset: { stats: '' } },
      { session }
    )
    
    console.log('✅ Stats field removed from all users')
  } catch (error) {
    console.error('❌ Error rolling back user stats migration:', error)
    throw error
  }
  
  console.log('Migration rollback completed: User Stats Migration')
}