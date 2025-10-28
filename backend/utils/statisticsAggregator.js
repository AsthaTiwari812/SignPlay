/**
 * Backend Statistics Aggregator
 * Provides MongoDB aggregation queries for user statistics and historical data analysis
 */

import Session from '../models/Session.js'
import GameResult from '../models/GameResult.js'
import mongoose from 'mongoose'

export class StatisticsAggregator {
  /**
   * Get basic user statistics using MongoDB aggregation
   */
  static async getUserBasicStats(userId) {
    try {
      const stats = await Session.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId)
          }
        },
        {
          $group: {
            _id: null,
            totalSessions: { $sum: 1 },
            avgAccuracy: { $avg: '$accuracy' },
            avgReactionTime: { $avg: '$reactionTime' },
            avgSteadiness: { $avg: '$steadiness' },
            avgDexterityScore: { $avg: '$dexterityScore' },
            maxDexterityScore: { $max: '$dexterityScore' },
            minReactionTime: { $min: '$reactionTime' },
            firstSession: { $min: '$createdAt' },
            lastSession: { $max: '$createdAt' }
          }
        }
      ])

      return stats.length > 0 ? stats[0] : {
        totalSessions: 0,
        avgAccuracy: 0,
        avgReactionTime: 0,
        avgSteadiness: 0,
        avgDexterityScore: 0,
        maxDexterityScore: 0,
        minReactionTime: 0,
        firstSession: null,
        lastSession: null
      }
    } catch (error) {
      console.error('Error calculating basic stats:', error)
      throw error
    }
  }

  /**
   * Get historical data analysis for specific time periods
   */
  static async getHistoricalAnalysis(userId, timeRanges = [7, 30, 90]) {
    try {
      const now = new Date()
      const analysis = {}

      for (const days of timeRanges) {
        const startDate = new Date(now.getTime() - (days * 24 * 60 * 60 * 1000))
        
        const periodStats = await Session.aggregate([
          {
            $match: {
              userId: new mongoose.Types.ObjectId(userId),
              createdAt: { $gte: startDate }
            }
          },
          {
            $group: {
              _id: null,
              totalSessions: { $sum: 1 },
              avgAccuracy: { $avg: '$accuracy' },
              avgReactionTime: { $avg: '$reactionTime' },
              avgSteadiness: { $avg: '$steadiness' },
              avgDexterityScore: { $avg: '$dexterityScore' },
              maxDexterityScore: { $max: '$dexterityScore' },
              minReactionTime: { $min: '$reactionTime' },
              sessions: { $push: '$$ROOT' }
            }
          }
        ])

        if (periodStats.length > 0) {
          const stats = periodStats[0]
          
          // Calculate improvement and consistency for this period
          const improvement = await this.calculatePeriodImprovement(stats.sessions)
          const consistency = this.calculatePeriodConsistency(stats.sessions)

          analysis[`last${days}Days`] = {
            ...stats,
            improvement,
            consistency
          }
        }
      }

      return analysis
    } catch (error) {
      console.error('Error calculating historical analysis:', error)
      throw error
    }
  }

  /**
   * Get daily session counts for streak calculation
   */
  static async getDailySessionCounts(userId, days = 365) {
    try {
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - days)

      const dailyCounts = await Session.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
              day: { $dayOfMonth: '$createdAt' }
            },
            sessionCount: { $sum: 1 },
            date: { $first: '$createdAt' }
          }
        },
        {
          $sort: { date: -1 }
        }
      ])

      return dailyCounts
    } catch (error) {
      console.error('Error calculating daily session counts:', error)
      throw error
    }
  }

  /**
   * Get achievement data for milestone tracking
   */
  static async getAchievementData(userId) {
    try {
      const [sessionStats, gameResults] = await Promise.all([
        this.getUserBasicStats(userId),
        GameResult.aggregate([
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
              _id: null,
              totalQuestions: { $sum: 1 },
              correctAnswers: { $sum: { $cond: ['$isCorrect', 1, 0] } },
              avgResponseTime: { $avg: '$responseTime' },
              fastestResponse: { $min: '$responseTime' }
            }
          }
        ])
      ])

      const gameStats = gameResults.length > 0 ? gameResults[0] : {
        totalQuestions: 0,
        correctAnswers: 0,
        avgResponseTime: 0,
        fastestResponse: 0
      }

      return {
        ...sessionStats,
        ...gameStats,
        questionAccuracy: gameStats.totalQuestions > 0 
          ? (gameStats.correctAnswers / gameStats.totalQuestions) * 100 
          : 0
      }
    } catch (error) {
      console.error('Error calculating achievement data:', error)
      throw error
    }
  }

  /**
   * Get performance trends over time
   */
  static async getPerformanceTrends(userId, days = 30) {
    try {
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - days)

      const trends = await Session.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(userId),
            createdAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
              day: { $dayOfMonth: '$createdAt' }
            },
            date: { $first: '$createdAt' },
            avgAccuracy: { $avg: '$accuracy' },
            avgReactionTime: { $avg: '$reactionTime' },
            avgSteadiness: { $avg: '$steadiness' },
            avgDexterityScore: { $avg: '$dexterityScore' },
            sessionCount: { $sum: 1 }
          }
        },
        {
          $sort: { date: 1 }
        }
      ])

      return trends
    } catch (error) {
      console.error('Error calculating performance trends:', error)
      throw error
    }
  }

  /**
   * Get user ranking compared to other users
   */
  static async getUserRanking(userId) {
    try {
      const userStats = await this.getUserBasicStats(userId)
      
      if (userStats.totalSessions === 0) {
        return {
          accuracyRank: null,
          dexterityRank: null,
          totalUsers: 0,
          percentile: 0
        }
      }

      // Get rankings for accuracy
      const accuracyRanking = await Session.aggregate([
        {
          $group: {
            _id: '$userId',
            avgAccuracy: { $avg: '$accuracy' },
            totalSessions: { $sum: 1 }
          }
        },
        {
          $match: {
            totalSessions: { $gte: 5 } // Only users with at least 5 sessions
          }
        },
        {
          $sort: { avgAccuracy: -1 }
        },
        {
          $group: {
            _id: null,
            users: { $push: { userId: '$_id', avgAccuracy: '$avgAccuracy' } },
            totalUsers: { $sum: 1 }
          }
        }
      ])

      // Get rankings for dexterity score
      const dexterityRanking = await Session.aggregate([
        {
          $group: {
            _id: '$userId',
            avgDexterityScore: { $avg: '$dexterityScore' },
            totalSessions: { $sum: 1 }
          }
        },
        {
          $match: {
            totalSessions: { $gte: 5 }
          }
        },
        {
          $sort: { avgDexterityScore: -1 }
        },
        {
          $group: {
            _id: null,
            users: { $push: { userId: '$_id', avgDexterityScore: '$avgDexterityScore' } },
            totalUsers: { $sum: 1 }
          }
        }
      ])

      let accuracyRank = null
      let dexterityRank = null
      let totalUsers = 0

      if (accuracyRanking.length > 0) {
        const accuracyUsers = accuracyRanking[0].users
        totalUsers = accuracyRanking[0].totalUsers
        accuracyRank = accuracyUsers.findIndex(user => 
          user.userId.toString() === userId.toString()
        ) + 1
      }

      if (dexterityRanking.length > 0) {
        const dexterityUsers = dexterityRanking[0].users
        dexterityRank = dexterityUsers.findIndex(user => 
          user.userId.toString() === userId.toString()
        ) + 1
      }

      const percentile = totalUsers > 0 && accuracyRank 
        ? ((totalUsers - accuracyRank + 1) / totalUsers) * 100 
        : 0

      return {
        accuracyRank,
        dexterityRank,
        totalUsers,
        percentile
      }
    } catch (error) {
      console.error('Error calculating user ranking:', error)
      throw error
    }
  }

  /**
   * Calculate improvement for a specific period
   */
  static async calculatePeriodImprovement(sessions) {
    if (sessions.length < 2) {
      return {
        accuracyTrend: 0,
        reactionTrend: 0,
        steadinessTrend: 0,
        dexterityTrend: 0,
        overallTrend: 'stable'
      }
    }

    // Sort sessions by date
    sessions.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))

    // Split into first and second half
    const midPoint = Math.floor(sessions.length / 2)
    const firstHalf = sessions.slice(0, midPoint)
    const secondHalf = sessions.slice(midPoint)

    const firstHalfAvg = {
      accuracy: firstHalf.reduce((sum, s) => sum + (s.accuracy || 0), 0) / firstHalf.length,
      reactionTime: firstHalf.reduce((sum, s) => sum + (s.reactionTime || 0), 0) / firstHalf.length,
      steadiness: firstHalf.reduce((sum, s) => sum + (s.steadiness || 0), 0) / firstHalf.length,
      dexterityScore: firstHalf.reduce((sum, s) => sum + (s.dexterityScore || 0), 0) / firstHalf.length
    }

    const secondHalfAvg = {
      accuracy: secondHalf.reduce((sum, s) => sum + (s.accuracy || 0), 0) / secondHalf.length,
      reactionTime: secondHalf.reduce((sum, s) => sum + (s.reactionTime || 0), 0) / secondHalf.length,
      steadiness: secondHalf.reduce((sum, s) => sum + (s.steadiness || 0), 0) / secondHalf.length,
      dexterityScore: secondHalf.reduce((sum, s) => sum + (s.dexterityScore || 0), 0) / secondHalf.length
    }

    const accuracyTrend = this.calculatePercentageChange(firstHalfAvg.accuracy, secondHalfAvg.accuracy)
    const reactionTrend = this.calculatePercentageChange(firstHalfAvg.reactionTime, secondHalfAvg.reactionTime)
    const steadinessTrend = this.calculatePercentageChange(firstHalfAvg.steadiness, secondHalfAvg.steadiness)
    const dexterityTrend = this.calculatePercentageChange(firstHalfAvg.dexterityScore, secondHalfAvg.dexterityScore)

    // Calculate overall trend (reaction time improvement is inverse)
    const improvementScore = accuracyTrend + (-reactionTrend) + steadinessTrend + dexterityTrend
    let overallTrend = 'stable'
    if (improvementScore > 5) overallTrend = 'improving'
    else if (improvementScore < -5) overallTrend = 'declining'

    return {
      accuracyTrend,
      reactionTrend,
      steadinessTrend,
      dexterityTrend,
      overallTrend,
      improvementScore
    }
  }

  /**
   * Calculate consistency for a specific period
   */
  static calculatePeriodConsistency(sessions) {
    if (sessions.length < 2) {
      return {
        accuracyConsistency: 100,
        reactionConsistency: 100,
        steadinessConsistency: 100,
        dexterityConsistency: 100,
        overallConsistency: 100
      }
    }

    const accuracyValues = sessions.map(s => s.accuracy || 0)
    const reactionValues = sessions.map(s => s.reactionTime || 0)
    const steadinessValues = sessions.map(s => s.steadiness || 0)
    const dexterityValues = sessions.map(s => s.dexterityScore || 0)

    const accuracyCV = this.calculateCoefficientOfVariation(accuracyValues)
    const reactionCV = this.calculateCoefficientOfVariation(reactionValues)
    const steadinessCV = this.calculateCoefficientOfVariation(steadinessValues)
    const dexterityCV = this.calculateCoefficientOfVariation(dexterityValues)

    const accuracyConsistency = Math.max(0, 100 - accuracyCV)
    const reactionConsistency = Math.max(0, 100 - reactionCV)
    const steadinessConsistency = Math.max(0, 100 - steadinessCV)
    const dexterityConsistency = Math.max(0, 100 - dexterityCV)

    const overallConsistency = (
      accuracyConsistency + reactionConsistency + 
      steadinessConsistency + dexterityConsistency
    ) / 4

    return {
      accuracyConsistency,
      reactionConsistency,
      steadinessConsistency,
      dexterityConsistency,
      overallConsistency
    }
  }

  // Helper methods
  static calculateMean(values) {
    if (values.length === 0) return 0
    return values.reduce((sum, val) => sum + (val || 0), 0) / values.length
  }

  static calculateStandardDeviation(values) {
    if (values.length === 0) return 0
    const mean = this.calculateMean(values)
    const variance = values.reduce((sum, val) => sum + Math.pow((val || 0) - mean, 2), 0) / values.length
    return Math.sqrt(variance)
  }

  static calculateCoefficientOfVariation(values) {
    const mean = this.calculateMean(values)
    const stdDev = this.calculateStandardDeviation(values)
    return mean === 0 ? 0 : (stdDev / mean) * 100
  }

  static calculatePercentageChange(oldValue, newValue) {
    if (oldValue === 0) return newValue > 0 ? 100 : 0
    return ((newValue - oldValue) / oldValue) * 100
  }
}

export default StatisticsAggregator