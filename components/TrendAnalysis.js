"use client"

import { useMemo } from "react"
import { format, parseISO, subDays, differenceInDays } from "date-fns"

// Enhanced analysis using backend statistics
function generateEnhancedAnalysis(sessions, trends, historical) {
  const insights = []
  const recommendations = []

  // Analyze trends from backend data
  const trendData = trends.map(trend => ({
    metric: 'Daily Average',
    date: format(parseISO(trend.date), 'MMM dd'),
    accuracy: trend.avgAccuracy || 0,
    reactionTime: trend.avgReactionTime || 0,
    steadiness: trend.avgSteadiness || 0,
    dexterityScore: trend.avgDexterityScore || 0,
    sessionCount: trend.sessionCount || 0
  }))

  // Historical comparison insights
  if (historical) {
    if (historical.last7Days && historical.last30Days) {
      const recent = historical.last7Days
      const monthly = historical.last30Days

      // Compare recent vs monthly performance
      if (recent.avgAccuracy > monthly.avgAccuracy + 5) {
        insights.push({
          type: 'positive',
          title: 'Recent Improvement',
          description: `Your accuracy in the last 7 days (${recent.avgAccuracy.toFixed(1)}%) is significantly better than your 30-day average (${monthly.avgAccuracy.toFixed(1)}%).`
        })
      }

      if (recent.avgReactionTime < monthly.avgReactionTime - 50) {
        insights.push({
          type: 'positive',
          title: 'Getting Faster',
          description: `Your reaction time has improved by ${(monthly.avgReactionTime - recent.avgReactionTime).toFixed(0)}ms in the last week.`
        })
      }

      // Improvement trend analysis
      if (recent.improvement && recent.improvement.overallTrend === 'improving') {
        insights.push({
          type: 'positive',
          title: 'Consistent Improvement',
          description: 'Your performance is showing steady improvement across all metrics.'
        })
      } else if (recent.improvement && recent.improvement.overallTrend === 'declining') {
        insights.push({
          type: 'warning',
          title: 'Performance Decline',
          description: 'Your recent performance has been declining. Consider taking a break or reviewing fundamentals.'
        })
        recommendations.push({
          title: 'Review and Rest',
          description: 'Take a short break and review basic gestures to regain your form.',
          priority: 'high'
        })
      }

      // Consistency analysis
      if (recent.consistency && recent.consistency.overallConsistency < 70) {
        insights.push({
          type: 'info',
          title: 'Inconsistent Performance',
          description: 'Your performance varies significantly between sessions.'
        })
        recommendations.push({
          title: 'Focus on Consistency',
          description: 'Try to maintain steady practice conditions and establish a routine.',
          priority: 'medium'
        })
      }
    }
  }

  // Session frequency analysis
  const recentSessions = sessions.filter(s => {
    const sessionDate = new Date(s.createdAt)
    const weekAgo = new Date()
    weekAgo.setDate(weekAgo.getDate() - 7)
    return sessionDate >= weekAgo
  })

  if (recentSessions.length < 3) {
    recommendations.push({
      title: 'Increase Practice Frequency',
      description: 'Try to practice more regularly. Aim for at least 3-4 sessions per week.',
      priority: 'medium'
    })
  }

  // Performance level recommendations
  const latestSession = sessions[0]
  if (latestSession) {
    if (latestSession.accuracy < 70) {
      recommendations.push({
        title: 'Focus on Accuracy',
        description: 'Your accuracy needs improvement. Take your time with each gesture and focus on proper form.',
        priority: 'high'
      })
    }

    if (latestSession.reactionTime > 1200) {
      recommendations.push({
        title: 'Speed Training',
        description: 'Practice quick recognition drills to improve your reaction time.',
        priority: 'medium'
      })
    }
  }

  return {
    trends: trendData,
    insights,
    recommendations
  }
}

export default function TrendAnalysis({ sessions, trends, historical }) {
  const analysis = useMemo(() => {
    if (!sessions || sessions.length < 2) {
      return {
        trends: [],
        insights: [],
        recommendations: []
      }
    }

    // Use enhanced trends data if available
    if (trends && trends.length > 0) {
      return generateEnhancedAnalysis(sessions, trends, historical)
    }

    // Sort sessions by date
    const sortedSessions = [...sessions].sort((a, b) => 
      new Date(a.createdAt) - new Date(b.createdAt)
    )

    // Calculate trends for different metrics
    const calculateTrend = (metric) => {
      const values = sortedSessions.map(s => s[metric] || 0)
      if (values.length < 2) return 0

      // Simple linear regression slope
      const n = values.length
      const sumX = (n * (n - 1)) / 2
      const sumY = values.reduce((a, b) => a + b, 0)
      const sumXY = values.reduce((sum, y, x) => sum + x * y, 0)
      const sumXX = (n * (n - 1) * (2 * n - 1)) / 6

      const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX)
      return slope
    }

    const trends = [
      {
        metric: 'Accuracy',
        trend: calculateTrend('accuracy'),
        current: sortedSessions[sortedSessions.length - 1]?.accuracy || 0,
        previous: sortedSessions[0]?.accuracy || 0,
        unit: '%'
      },
      {
        metric: 'Reaction Time',
        trend: calculateTrend('reactionTime'),
        current: sortedSessions[sortedSessions.length - 1]?.reactionTime || 0,
        previous: sortedSessions[0]?.reactionTime || 0,
        unit: 'ms',
        inverse: true
      },
      {
        metric: 'Steadiness',
        trend: calculateTrend('steadiness'),
        current: sortedSessions[sortedSessions.length - 1]?.steadiness || 0,
        previous: sortedSessions[0]?.steadiness || 0,
        unit: ''
      },
      {
        metric: 'Dexterity Score',
        trend: calculateTrend('dexterityScore'),
        current: sortedSessions[sortedSessions.length - 1]?.dexterityScore || 0,
        previous: sortedSessions[0]?.dexterityScore || 0,
        unit: ''
      }
    ]

    // Generate insights based on trends and data
    const insights = []
    const recommendations = []

    // Accuracy insights
    const accuracyTrend = trends.find(t => t.metric === 'Accuracy')
    if (accuracyTrend.trend > 0.1) {
      insights.push({
        type: 'positive',
        title: 'Improving Accuracy',
        description: `Your accuracy has improved by ${(accuracyTrend.current - accuracyTrend.previous).toFixed(1)}% over time.`
      })
    } else if (accuracyTrend.trend < -0.1) {
      insights.push({
        type: 'warning',
        title: 'Accuracy Declining',
        description: `Your accuracy has decreased by ${Math.abs(accuracyTrend.current - accuracyTrend.previous).toFixed(1)}% recently.`
      })
      recommendations.push({
        title: 'Focus on Accuracy',
        description: 'Take your time with gestures and focus on precision over speed.',
        priority: 'high'
      })
    }

    // Reaction time insights
    const reactionTrend = trends.find(t => t.metric === 'Reaction Time')
    if (reactionTrend.trend < -10) { // Improving (getting faster)
      insights.push({
        type: 'positive',
        title: 'Getting Faster',
        description: `Your reaction time has improved by ${Math.abs(reactionTrend.current - reactionTrend.previous).toFixed(0)}ms.`
      })
    } else if (reactionTrend.trend > 10) { // Getting slower
      insights.push({
        type: 'warning',
        title: 'Reaction Time Slowing',
        description: `Your reaction time has increased by ${(reactionTrend.current - reactionTrend.previous).toFixed(0)}ms.`
      })
      recommendations.push({
        title: 'Practice Speed',
        description: 'Try shorter, more frequent practice sessions to improve reaction time.',
        priority: 'medium'
      })
    }

    // Session frequency analysis
    const daysSinceFirst = differenceInDays(
      new Date(sortedSessions[sortedSessions.length - 1].createdAt),
      new Date(sortedSessions[0].createdAt)
    )
    const avgSessionsPerDay = sessions.length / Math.max(daysSinceFirst, 1)

    if (avgSessionsPerDay < 0.5) {
      recommendations.push({
        title: 'Increase Practice Frequency',
        description: 'Try to practice more regularly. Consistent daily practice leads to better results.',
        priority: 'medium'
      })
    }

    // Performance consistency analysis
    const accuracyValues = sessions.map(s => s.accuracy || 0)
    const accuracyStdDev = Math.sqrt(
      accuracyValues.reduce((sum, val) => {
        const mean = accuracyValues.reduce((a, b) => a + b, 0) / accuracyValues.length
        return sum + Math.pow(val - mean, 2)
      }, 0) / accuracyValues.length
    )

    if (accuracyStdDev > 15) {
      insights.push({
        type: 'info',
        title: 'Inconsistent Performance',
        description: 'Your performance varies significantly between sessions.'
      })
      recommendations.push({
        title: 'Focus on Consistency',
        description: 'Try to maintain steady practice conditions and warm up before each session.',
        priority: 'low'
      })
    }

    // Best performance insights
    const bestSession = sessions.reduce((best, current) => 
      (current.dexterityScore || 0) > (best.dexterityScore || 0) ? current : best
    )

    insights.push({
      type: 'achievement',
      title: 'Personal Best',
      description: `Your best dexterity score is ${bestSession.dexterityScore?.toFixed(0) || 0} achieved on ${format(parseISO(bestSession.createdAt), 'MMM dd, yyyy')}.`
    })

    return { trends, insights, recommendations }
  }, [sessions])

  const getTrendIcon = (trend, inverse = false) => {
    const threshold = inverse ? -0.1 : 0.1
    const isImproving = inverse ? trend < -threshold : trend > threshold
    const isWorsening = inverse ? trend > threshold : trend < -threshold

    if (isImproving) return "📈"
    if (isWorsening) return "📉"
    return "➡️"
  }

  const getTrendClass = (trend, inverse = false) => {
    const threshold = inverse ? -0.1 : 0.1
    const isImproving = inverse ? trend < -threshold : trend > threshold
    const isWorsening = inverse ? trend > threshold : trend < -threshold

    if (isImproving) return "trend-positive"
    if (isWorsening) return "trend-negative"
    return "trend-neutral"
  }

  const getInsightIcon = (type) => {
    switch (type) {
      case 'positive': return "🎉"
      case 'warning': return "⚠️"
      case 'info': return "ℹ️"
      case 'achievement': return "🏆"
      default: return "📊"
    }
  }

  const getPriorityClass = (priority) => {
    switch (priority) {
      case 'high': return 'priority-high'
      case 'medium': return 'priority-medium'
      case 'low': return 'priority-low'
      default: return ''
    }
  }

  if (!sessions || sessions.length < 2) {
    return (
      <div className="trend-analysis">
        <h3>Trend Analysis</h3>
        <div className="analysis-empty">
          <p>Complete more sessions to see detailed trend analysis and personalized recommendations.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="trend-analysis">
      <h3>Trend Analysis & Insights</h3>
      
      {/* Trend Summary */}
      <div className="trends-summary">
        <h4>Performance Trends</h4>
        <div className="trends-grid">
          {analysis.trends.map((trend, index) => (
            <div key={index} className={`trend-item ${getTrendClass(trend.trend, trend.inverse)}`}>
              <div className="trend-header">
                <span className="trend-icon">{getTrendIcon(trend.trend, trend.inverse)}</span>
                <span className="trend-metric">{trend.metric}</span>
              </div>
              <div className="trend-values">
                <span className="current-value">
                  {trend.current.toFixed(trend.unit === 'ms' ? 0 : 1)}{trend.unit}
                </span>
                <span className="change-value">
                  {trend.current > trend.previous ? '+' : ''}
                  {(trend.current - trend.previous).toFixed(trend.unit === 'ms' ? 0 : 1)}{trend.unit}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Insights */}
      {analysis.insights.length > 0 && (
        <div className="insights-section">
          <h4>Key Insights</h4>
          <div className="insights-list">
            {analysis.insights.map((insight, index) => (
              <div key={index} className={`insight-item insight-${insight.type}`}>
                <span className="insight-icon">{getInsightIcon(insight.type)}</span>
                <div className="insight-content">
                  <h5>{insight.title}</h5>
                  <p>{insight.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {analysis.recommendations.length > 0 && (
        <div className="recommendations-section">
          <h4>Personalized Recommendations</h4>
          <div className="recommendations-list">
            {analysis.recommendations.map((rec, index) => (
              <div key={index} className={`recommendation-item ${getPriorityClass(rec.priority)}`}>
                <div className="recommendation-header">
                  <h5>{rec.title}</h5>
                  <span className={`priority-badge ${getPriorityClass(rec.priority)}`}>
                    {rec.priority}
                  </span>
                </div>
                <p>{rec.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}