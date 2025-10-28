/**
 * Statistics Calculator Utility
 * Provides comprehensive statistical analysis for user progress tracking
 */

import { format, parseISO, differenceInDays, startOfDay, endOfDay, subDays } from "date-fns"

export class StatisticsCalculator {
  constructor(sessions = []) {
    this.sessions = sessions.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
  }

  /**
   * Calculate basic aggregation statistics
   */
  calculateBasicStats() {
    if (this.sessions.length === 0) {
      return {
        totalSessions: 0,
        avgAccuracy: 0,
        avgReactionTime: 0,
        avgSteadiness: 0,
        avgDexterityScore: 0,
        maxDexterityScore: 0,
        minReactionTime: 0
      }
    }

    const accuracyValues = this.sessions.map(s => s.accuracy || 0)
    const reactionValues = this.sessions.map(s => s.reactionTime || 0)
    const steadinessValues = this.sessions.map(s => s.steadiness || 0)
    const dexterityValues = this.sessions.map(s => s.dexterityScore || 0)

    return {
      totalSessions: this.sessions.length,
      avgAccuracy: this.calculateMean(accuracyValues),
      avgReactionTime: this.calculateMean(reactionValues),
      avgSteadiness: this.calculateMean(steadinessValues),
      avgDexterityScore: this.calculateMean(dexterityValues),
      maxDexterityScore: Math.max(...dexterityValues),
      minReactionTime: Math.min(...reactionValues.filter(v => v > 0))
    }
  }

  /**
   * Calculate historical data analysis and comparison
   */
  calculateHistoricalAnalysis(timeRanges = [7, 30, 90]) {
    const now = new Date()
    const analysis = {}

    timeRanges.forEach(days => {
      const startDate = subDays(now, days)
      const periodSessions = this.sessions.filter(s => 
        new Date(s.createdAt) >= startDate
      )

      if (periodSessions.length > 0) {
        const calculator = new StatisticsCalculator(periodSessions)
        analysis[`last${days}Days`] = {
          ...calculator.calculateBasicStats(),
          improvement: calculator.calculateImprovement(),
          consistency: calculator.calculateConsistency()
        }
      }
    })

    return analysis
  }

  /**
   * Calculate improvement trends over time
   */
  calculateImprovement() {
    if (this.sessions.length < 2) {
      return {
        accuracyTrend: 0,
        reactionTrend: 0,
        steadinessTrend: 0,
        dexterityTrend: 0,
        overallTrend: 'stable'
      }
    }

    // Split sessions into first and second half for comparison
    const midPoint = Math.floor(this.sessions.length / 2)
    const firstHalf = this.sessions.slice(0, midPoint)
    const secondHalf = this.sessions.slice(midPoint)

    const firstHalfStats = new StatisticsCalculator(firstHalf).calculateBasicStats()
    const secondHalfStats = new StatisticsCalculator(secondHalf).calculateBasicStats()

    const accuracyTrend = this.calculatePercentageChange(
      firstHalfStats.avgAccuracy, 
      secondHalfStats.avgAccuracy
    )
    
    const reactionTrend = this.calculatePercentageChange(
      firstHalfStats.avgReactionTime, 
      secondHalfStats.avgReactionTime
    )
    
    const steadinessTrend = this.calculatePercentageChange(
      firstHalfStats.avgSteadiness, 
      secondHalfStats.avgSteadiness
    )
    
    const dexterityTrend = this.calculatePercentageChange(
      firstHalfStats.avgDexterityScore, 
      secondHalfStats.avgDexterityScore
    )

    // Determine overall trend (reaction time improvement is inverse)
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
   * Calculate consistency metrics
   */
  calculateConsistency() {
    if (this.sessions.length < 2) {
      return {
        accuracyConsistency: 100,
        reactionConsistency: 100,
        steadinessConsistency: 100,
        dexterityConsistency: 100,
        overallConsistency: 100
      }
    }

    const accuracyValues = this.sessions.map(s => s.accuracy || 0)
    const reactionValues = this.sessions.map(s => s.reactionTime || 0)
    const steadinessValues = this.sessions.map(s => s.steadiness || 0)
    const dexterityValues = this.sessions.map(s => s.dexterityScore || 0)

    // Calculate coefficient of variation (CV) for each metric
    const accuracyCV = this.calculateCoefficientOfVariation(accuracyValues)
    const reactionCV = this.calculateCoefficientOfVariation(reactionValues)
    const steadinessCV = this.calculateCoefficientOfVariation(steadinessValues)
    const dexterityCV = this.calculateCoefficientOfVariation(dexterityValues)

    // Convert CV to consistency score (lower CV = higher consistency)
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

  /**
   * Calculate achievement and milestone tracking
   */
  calculateAchievements() {
    const achievements = []
    const milestones = []

    if (this.sessions.length === 0) {
      return { achievements, milestones }
    }

    const stats = this.calculateBasicStats()
    const improvement = this.calculateImprovement()
    const consistency = this.calculateConsistency()

    // Session count milestones
    const sessionMilestones = [1, 5, 10, 25, 50, 100, 250, 500]
    sessionMilestones.forEach(count => {
      if (stats.totalSessions >= count) {
        milestones.push({
          type: 'sessions',
          title: `${count} Sessions Completed`,
          description: `You've completed ${count} practice sessions!`,
          achieved: true,
          achievedDate: this.sessions[count - 1]?.createdAt
        })
      }
    })

    // Accuracy achievements
    if (stats.avgAccuracy >= 95) {
      achievements.push({
        type: 'accuracy',
        title: 'Precision Master',
        description: 'Achieved 95%+ average accuracy',
        level: 'gold'
      })
    } else if (stats.avgAccuracy >= 85) {
      achievements.push({
        type: 'accuracy',
        title: 'Accuracy Expert',
        description: 'Achieved 85%+ average accuracy',
        level: 'silver'
      })
    } else if (stats.avgAccuracy >= 75) {
      achievements.push({
        type: 'accuracy',
        title: 'Getting Accurate',
        description: 'Achieved 75%+ average accuracy',
        level: 'bronze'
      })
    }

    // Speed achievements
    if (stats.avgReactionTime <= 500) {
      achievements.push({
        type: 'speed',
        title: 'Lightning Fast',
        description: 'Average reaction time under 500ms',
        level: 'gold'
      })
    } else if (stats.avgReactionTime <= 750) {
      achievements.push({
        type: 'speed',
        title: 'Quick Responder',
        description: 'Average reaction time under 750ms',
        level: 'silver'
      })
    } else if (stats.avgReactionTime <= 1000) {
      achievements.push({
        type: 'speed',
        title: 'Getting Faster',
        description: 'Average reaction time under 1 second',
        level: 'bronze'
      })
    }

    // Improvement achievements
    if (improvement.overallTrend === 'improving' && improvement.improvementScore > 15) {
      achievements.push({
        type: 'improvement',
        title: 'Rapid Improver',
        description: 'Showing significant improvement across all metrics',
        level: 'gold'
      })
    } else if (improvement.overallTrend === 'improving') {
      achievements.push({
        type: 'improvement',
        title: 'On the Rise',
        description: 'Showing steady improvement',
        level: 'silver'
      })
    }

    // Consistency achievements
    if (consistency.overallConsistency >= 90) {
      achievements.push({
        type: 'consistency',
        title: 'Rock Solid',
        description: 'Extremely consistent performance',
        level: 'gold'
      })
    } else if (consistency.overallConsistency >= 80) {
      achievements.push({
        type: 'consistency',
        title: 'Steady Performer',
        description: 'Very consistent performance',
        level: 'silver'
      })
    }

    // Streak achievements
    const currentStreak = this.calculateCurrentStreak()
    if (currentStreak >= 30) {
      achievements.push({
        type: 'streak',
        title: 'Dedication Master',
        description: `${currentStreak} day practice streak!`,
        level: 'gold'
      })
    } else if (currentStreak >= 14) {
      achievements.push({
        type: 'streak',
        title: 'Committed Learner',
        description: `${currentStreak} day practice streak!`,
        level: 'silver'
      })
    } else if (currentStreak >= 7) {
      achievements.push({
        type: 'streak',
        title: 'Week Warrior',
        description: `${currentStreak} day practice streak!`,
        level: 'bronze'
      })
    }

    return { achievements, milestones }
  }

  /**
   * Calculate daily practice streaks
   */
  calculateCurrentStreak() {
    if (this.sessions.length === 0) return 0

    const today = startOfDay(new Date())
    let currentDate = today
    let streak = 0

    // Check if there's a session today or yesterday (to account for timezone differences)
    const hasSessionToday = this.sessions.some(s => 
      startOfDay(new Date(s.createdAt)).getTime() === today.getTime()
    )
    
    const yesterday = subDays(today, 1)
    const hasSessionYesterday = this.sessions.some(s => 
      startOfDay(new Date(s.createdAt)).getTime() === yesterday.getTime()
    )

    // Start from yesterday if no session today, otherwise start from today
    if (!hasSessionToday && hasSessionYesterday) {
      currentDate = yesterday
    } else if (!hasSessionToday) {
      return 0
    }

    // Count consecutive days with sessions
    while (true) {
      const hasSession = this.sessions.some(s => 
        startOfDay(new Date(s.createdAt)).getTime() === currentDate.getTime()
      )

      if (hasSession) {
        streak++
        currentDate = subDays(currentDate, 1)
      } else {
        break
      }
    }

    return streak
  }

  /**
   * Generate personalized insights based on statistics
   */
  generateInsights() {
    const stats = this.calculateBasicStats()
    const improvement = this.calculateImprovement()
    const consistency = this.calculateConsistency()
    const achievements = this.calculateAchievements()

    const insights = []
    const recommendations = []

    // Performance insights
    if (stats.avgAccuracy >= 90) {
      insights.push({
        type: 'positive',
        title: 'Excellent Accuracy',
        description: `Your ${stats.avgAccuracy.toFixed(1)}% accuracy is outstanding!`
      })
    } else if (stats.avgAccuracy < 70) {
      insights.push({
        type: 'warning',
        title: 'Accuracy Needs Work',
        description: `Your ${stats.avgAccuracy.toFixed(1)}% accuracy has room for improvement.`
      })
      recommendations.push({
        title: 'Focus on Precision',
        description: 'Take your time with each gesture and focus on proper hand positioning.',
        priority: 'high'
      })
    }

    // Speed insights
    if (stats.avgReactionTime <= 600) {
      insights.push({
        type: 'positive',
        title: 'Great Response Time',
        description: `Your ${stats.avgReactionTime.toFixed(0)}ms average reaction time is excellent!`
      })
    } else if (stats.avgReactionTime > 1200) {
      insights.push({
        type: 'info',
        title: 'Room for Speed Improvement',
        description: `Your ${stats.avgReactionTime.toFixed(0)}ms reaction time can be improved with practice.`
      })
      recommendations.push({
        title: 'Practice Speed Drills',
        description: 'Try shorter, more frequent sessions to build muscle memory and improve reaction time.',
        priority: 'medium'
      })
    }

    // Improvement insights
    if (improvement.overallTrend === 'improving') {
      insights.push({
        type: 'positive',
        title: 'Steady Improvement',
        description: 'Your performance is consistently getting better over time!'
      })
    } else if (improvement.overallTrend === 'declining') {
      insights.push({
        type: 'warning',
        title: 'Performance Declining',
        description: 'Your recent performance has been lower than usual.'
      })
      recommendations.push({
        title: 'Review Fundamentals',
        description: 'Consider reviewing basic gestures and taking breaks to avoid fatigue.',
        priority: 'high'
      })
    }

    // Consistency insights
    if (consistency.overallConsistency >= 85) {
      insights.push({
        type: 'positive',
        title: 'Very Consistent',
        description: 'Your performance is remarkably consistent across sessions!'
      })
    } else if (consistency.overallConsistency < 60) {
      insights.push({
        type: 'info',
        title: 'Variable Performance',
        description: 'Your performance varies significantly between sessions.'
      })
      recommendations.push({
        title: 'Establish Routine',
        description: 'Try to practice at the same time each day and in similar conditions.',
        priority: 'medium'
      })
    }

    // Session frequency insights
    const streak = this.calculateCurrentStreak()
    if (streak >= 7) {
      insights.push({
        type: 'achievement',
        title: 'Great Practice Streak',
        description: `You've practiced for ${streak} consecutive days!`
      })
    } else if (streak === 0) {
      recommendations.push({
        title: 'Build a Practice Habit',
        description: 'Try to practice a little bit every day to build consistency.',
        priority: 'low'
      })
    }

    return {
      insights,
      recommendations,
      achievements: achievements.achievements,
      milestones: achievements.milestones
    }
  }

  // Helper methods
  calculateMean(values) {
    if (values.length === 0) return 0
    return values.reduce((sum, val) => sum + (val || 0), 0) / values.length
  }

  calculateStandardDeviation(values) {
    if (values.length === 0) return 0
    const mean = this.calculateMean(values)
    const variance = values.reduce((sum, val) => sum + Math.pow((val || 0) - mean, 2), 0) / values.length
    return Math.sqrt(variance)
  }

  calculateCoefficientOfVariation(values) {
    const mean = this.calculateMean(values)
    const stdDev = this.calculateStandardDeviation(values)
    return mean === 0 ? 0 : (stdDev / mean) * 100
  }

  calculatePercentageChange(oldValue, newValue) {
    if (oldValue === 0) return newValue > 0 ? 100 : 0
    return ((newValue - oldValue) / oldValue) * 100
  }
}

// Export utility functions for use in other components
export const calculateSessionStats = (sessions) => {
  const calculator = new StatisticsCalculator(sessions)
  return calculator.calculateBasicStats()
}

export const calculateUserProgress = (sessions) => {
  const calculator = new StatisticsCalculator(sessions)
  return {
    basicStats: calculator.calculateBasicStats(),
    improvement: calculator.calculateImprovement(),
    consistency: calculator.calculateConsistency(),
    insights: calculator.generateInsights()
  }
}

export const calculateAchievements = (sessions) => {
  const calculator = new StatisticsCalculator(sessions)
  return calculator.calculateAchievements()
}

export default StatisticsCalculator