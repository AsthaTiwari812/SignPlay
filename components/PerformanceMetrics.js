"use client"

import { useMemo } from "react"

export default function PerformanceMetrics({ stats, onMetricClick, isMobile }) {
  const metrics = useMemo(() => {
    if (!stats) return []

    return [
      {
        title: "Total Sessions",
        value: stats.total_sessions || 0,
        format: (val) => val.toString(),
        icon: "🎯",
        trend: null
      },
      {
        title: "Average Accuracy",
        value: stats.avg_accuracy || 0,
        format: (val) => `${val.toFixed(1)}%`,
        icon: "🎯",
        trend: stats.accuracy_trend || null
      },
      {
        title: "Avg Reaction Time",
        value: stats.avg_reaction_time || 0,
        format: (val) => `${val.toFixed(0)}ms`,
        icon: "⚡",
        trend: stats.reaction_trend || null,
        inverse: true // Lower is better
      },
      {
        title: "Steadiness Score",
        value: stats.avg_steadiness || 0,
        format: (val) => val.toFixed(1),
        icon: "🎯",
        trend: stats.steadiness_trend || null
      },
      {
        title: "Dexterity Score",
        value: stats.avg_dexterity_score || 0,
        format: (val) => val.toFixed(0),
        icon: "🏆",
        trend: stats.dexterity_trend || null
      },
      {
        title: "Personal Best",
        value: stats.max_dexterity_score || 0,
        format: (val) => val.toFixed(0),
        icon: "⭐",
        trend: null
      }
    ]
  }, [stats])

  const getTrendIcon = (trend, inverse = false) => {
    if (!trend) return null
    
    const isPositive = inverse ? trend < 0 : trend > 0
    const isNegative = inverse ? trend > 0 : trend < 0
    
    if (isPositive) return "📈"
    if (isNegative) return "📉"
    return "➡️"
  }

  const getTrendClass = (trend, inverse = false) => {
    if (!trend) return ""
    
    const isPositive = inverse ? trend < 0 : trend > 0
    const isNegative = inverse ? trend > 0 : trend < 0
    
    if (isPositive) return "trend-positive"
    if (isNegative) return "trend-negative"
    return "trend-neutral"
  }

  const handleMetricClick = (metric) => {
    if (onMetricClick) {
      onMetricClick(metric.title, { 
        value: metric.value, 
        trend: metric.trend,
        title: metric.title 
      })
    }
  }

  return (
    <div className={`performance-metrics ${isMobile ? 'mobile-metrics' : ''}`}>
      <h3>Performance Overview</h3>
      <div className={`metrics-grid ${isMobile ? 'mobile-grid' : ''}`}>
        {metrics.map((metric, index) => (
          <div 
            key={index} 
            className={`metric-card ${onMetricClick ? 'clickable' : ''}`}
            onClick={() => handleMetricClick(metric)}
          >
            <div className="metric-header">
              <span className="metric-icon">{metric.icon}</span>
              <h4>{metric.title}</h4>
            </div>
            <div className="metric-value">
              <span className="value">{metric.format(metric.value)}</span>
              {metric.trend !== null && (
                <div className={`trend ${getTrendClass(metric.trend, metric.inverse)}`}>
                  <span className="trend-icon">{getTrendIcon(metric.trend, metric.inverse)}</span>
                  <span className="trend-value">
                    {Math.abs(metric.trend).toFixed(1)}%
                  </span>
                </div>
              )}
            </div>
            {onMetricClick && (
              <div className="metric-hint">
                {isMobile ? 'Tap for details' : 'Click for detailed view'}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}