"use client"

import { useMemo } from "react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  PieChart,
  Pie,
  Cell
} from "recharts"
import { format, parseISO, subDays, startOfDay } from "date-fns"

export default function ProgressCharts({ sessions, stats, onMetricClick, isMobile, focusMetric, drillDown }) {
  // Prepare data for trend analysis
  const trendData = useMemo(() => {
    if (!sessions || sessions.length === 0) return []

    // Sort sessions by date and group by day
    const sortedSessions = [...sessions].sort((a, b) => 
      new Date(a.createdAt) - new Date(b.createdAt)
    )

    const dailyData = {}
    
    sortedSessions.forEach(session => {
      const date = format(parseISO(session.createdAt), 'yyyy-MM-dd')
      
      if (!dailyData[date]) {
        dailyData[date] = {
          date,
          sessions: [],
          accuracy: 0,
          reactionTime: 0,
          steadiness: 0,
          dexterityScore: 0,
          count: 0
        }
      }
      
      dailyData[date].sessions.push(session)
      dailyData[date].accuracy += session.accuracy || 0
      dailyData[date].reactionTime += session.reactionTime || 0
      dailyData[date].steadiness += session.steadiness || 0
      dailyData[date].dexterityScore += session.dexterityScore || 0
      dailyData[date].count += 1
    })

    // Calculate averages and format for charts
    return Object.values(dailyData).map(day => ({
      date: format(parseISO(day.date), 'MMM dd'),
      fullDate: day.date,
      accuracy: (day.accuracy / day.count).toFixed(1),
      reactionTime: Math.round(day.reactionTime / day.count),
      steadiness: (day.steadiness / day.count).toFixed(1),
      dexterityScore: Math.round(day.dexterityScore / day.count),
      sessionCount: day.count
    }))
  }, [sessions])

  // Prepare radar chart data for skill assessment
  const skillData = useMemo(() => {
    if (!stats) return []

    return [
      {
        skill: 'Accuracy',
        value: stats.avg_accuracy || 0,
        fullMark: 100
      },
      {
        skill: 'Speed',
        value: Math.max(0, 100 - (stats.avg_reaction_time || 1000) / 10), // Convert reaction time to 0-100 scale
        fullMark: 100
      },
      {
        skill: 'Steadiness',
        value: (stats.avg_steadiness || 0) * 10, // Scale to 0-100
        fullMark: 100
      },
      {
        skill: 'Dexterity',
        value: Math.min(100, (stats.avg_dexterity_score || 0) / 10), // Scale to 0-100
        fullMark: 100
      },
      {
        skill: 'Consistency',
        value: Math.max(0, 100 - (stats.std_deviation || 20)), // Inverse of standard deviation
        fullMark: 100
      }
    ]
  }, [stats])

  // Prepare session distribution data
  const sessionDistribution = useMemo(() => {
    if (!sessions || sessions.length === 0) return []

    const ranges = [
      { name: 'Excellent (90-100%)', min: 90, max: 100, color: '#10b981' },
      { name: 'Good (75-89%)', min: 75, max: 89, color: '#3b82f6' },
      { name: 'Fair (60-74%)', min: 60, max: 74, color: '#f59e0b' },
      { name: 'Needs Practice (<60%)', min: 0, max: 59, color: '#ef4444' }
    ]

    return ranges.map(range => ({
      name: range.name,
      value: sessions.filter(s => 
        (s.accuracy || 0) >= range.min && (s.accuracy || 0) <= range.max
      ).length,
      color: range.color
    })).filter(item => item.value > 0)
  }, [sessions])

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="chart-tooltip">
          <p className="tooltip-label">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} style={{ color: entry.color }}>
              {`${entry.dataKey}: ${entry.value}${entry.dataKey === 'accuracy' ? '%' : entry.dataKey === 'reactionTime' ? 'ms' : ''}`}
            </p>
          ))}
          {onMetricClick && (
            <p className="tooltip-hint">Click to drill down</p>
          )}
        </div>
      )
    }
    return null
  }

  const handleChartClick = (data, metric) => {
    if (onMetricClick && data && data.activePayload) {
      const clickedData = data.activePayload[0].payload
      onMetricClick(metric, clickedData)
    }
  }

  if (!sessions || sessions.length === 0) {
    return (
      <div className="charts-empty">
        <p>No data available for charts. Complete more sessions to see your progress!</p>
      </div>
    )
  }

  // Determine which charts to show based on focus and mobile view
  const shouldShowChart = (chartType) => {
    if (drillDown && focusMetric) {
      return chartType === focusMetric || chartType === 'trends'
    }
    if (isMobile) {
      return ['trends', 'activity'].includes(chartType)
    }
    return true
  }

  const getChartHeight = (chartType) => {
    if (drillDown) return 400
    if (isMobile) return 250
    return chartType === 'trends' ? 300 : 250
  }

  return (
    <div className={`progress-charts ${isMobile ? 'mobile-charts' : ''} ${drillDown ? 'drill-down' : ''}`}>
      <h3>Progress Analytics</h3>
      
      {/* Performance Trend Chart */}
      {shouldShowChart('trends') && (
        <div className="chart-container interactive-chart">
          <div className="chart-header">
            <h4>Performance Trends Over Time</h4>
            {onMetricClick && !drillDown && (
              <span className="chart-hint">Click on data points to drill down</span>
            )}
          </div>
          <ResponsiveContainer width="100%" height={getChartHeight('trends')}>
            <LineChart 
              data={trendData}
              onClick={(data) => handleChartClick(data, 'Performance Trends')}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="date" 
                fontSize={isMobile ? 10 : 12}
                angle={isMobile ? -45 : 0}
                textAnchor={isMobile ? 'end' : 'middle'}
                height={isMobile ? 60 : 30}
              />
              <YAxis fontSize={isMobile ? 10 : 12} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="accuracy" 
                stroke="#10b981" 
                strokeWidth={isMobile ? 1.5 : 2}
                dot={{ fill: '#10b981', strokeWidth: 2, r: isMobile ? 3 : 4 }}
                name="Accuracy (%)"
              />
              <Line 
                type="monotone" 
                dataKey="dexterityScore" 
                stroke="#3b82f6" 
                strokeWidth={isMobile ? 1.5 : 2}
                dot={{ fill: '#3b82f6', strokeWidth: 2, r: isMobile ? 3 : 4 }}
                name="Dexterity Score"
              />
              <Line 
                type="monotone" 
                dataKey="steadiness" 
                stroke="#8b5cf6" 
                strokeWidth={isMobile ? 1.5 : 2}
                dot={{ fill: '#8b5cf6', strokeWidth: 2, r: isMobile ? 3 : 4 }}
                name="Steadiness"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Session Activity Chart */}
      {shouldShowChart('activity') && (
        <div className="chart-container interactive-chart">
          <div className="chart-header">
            <h4>Daily Session Activity</h4>
            {onMetricClick && !drillDown && (
              <span className="chart-hint">Click on bars to see session details</span>
            )}
          </div>
          <ResponsiveContainer width="100%" height={getChartHeight('activity')}>
            <BarChart 
              data={trendData}
              onClick={(data) => handleChartClick(data, 'Session Activity')}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="date" 
                fontSize={isMobile ? 10 : 12}
                angle={isMobile ? -45 : 0}
                textAnchor={isMobile ? 'end' : 'middle'}
                height={isMobile ? 60 : 30}
              />
              <YAxis fontSize={isMobile ? 10 : 12} />
              <Tooltip content={<CustomTooltip />} />
              <Bar 
                dataKey="sessionCount" 
                fill="#f59e0b" 
                name="Sessions"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {!isMobile && (
        <div className="charts-row">
          {/* Skill Assessment Radar */}
          {shouldShowChart('skills') && (
            <div className="chart-container half-width interactive-chart">
              <div className="chart-header">
                <h4>Skill Assessment</h4>
                {onMetricClick && !drillDown && (
                  <span className="chart-hint">Click to view skill breakdown</span>
                )}
              </div>
              <ResponsiveContainer width="100%" height={getChartHeight('skills')}>
                <RadarChart 
                  data={skillData}
                  onClick={(data) => handleChartClick(data, 'Skill Assessment')}
                >
                  <PolarGrid />
                  <PolarAngleAxis dataKey="skill" />
                  <PolarRadiusAxis 
                    angle={90} 
                    domain={[0, 100]} 
                    tick={false}
                  />
                  <Radar
                    name="Your Skills"
                    dataKey="value"
                    stroke="#667eea"
                    fill="#667eea"
                    fillOpacity={0.3}
                    strokeWidth={2}
                  />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Performance Distribution */}
          {shouldShowChart('distribution') && (
            <div className="chart-container half-width interactive-chart">
              <div className="chart-header">
                <h4>Accuracy Distribution</h4>
                {onMetricClick && !drillDown && (
                  <span className="chart-hint">Click segments for details</span>
                )}
              </div>
              <ResponsiveContainer width="100%" height={getChartHeight('distribution')}>
                <PieChart onClick={(data) => handleChartClick(data, 'Accuracy Distribution')}>
                  <Pie
                    data={sessionDistribution}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => isMobile ? `${(percent * 100).toFixed(0)}%` : `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={isMobile ? 60 : 80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {sessionDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* Reaction Time Analysis */}
      {shouldShowChart('reactionTime') && (
        <div className="chart-container interactive-chart">
          <div className="chart-header">
            <h4>Reaction Time Analysis</h4>
            {onMetricClick && !drillDown && (
              <span className="chart-hint">Click to analyze reaction patterns</span>
            )}
          </div>
          <ResponsiveContainer width="100%" height={getChartHeight('reactionTime')}>
            <LineChart 
              data={trendData}
              onClick={(data) => handleChartClick(data, 'Reaction Time')}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="date" 
                fontSize={isMobile ? 10 : 12}
                angle={isMobile ? -45 : 0}
                textAnchor={isMobile ? 'end' : 'middle'}
                height={isMobile ? 60 : 30}
              />
              <YAxis fontSize={isMobile ? 10 : 12} />
              <Tooltip content={<CustomTooltip />} />
              <Line 
                type="monotone" 
                dataKey="reactionTime" 
                stroke="#ef4444" 
                strokeWidth={isMobile ? 1.5 : 2}
                dot={{ fill: '#ef4444', strokeWidth: 2, r: isMobile ? 3 : 4 }}
                name="Reaction Time (ms)"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Mobile-specific compact charts */}
      {isMobile && shouldShowChart('skills') && (
        <div className="chart-container mobile-compact">
          <h4>Skill Overview</h4>
          <div className="mobile-skills-grid">
            {skillData.map((skill, index) => (
              <div key={index} className="mobile-skill-item" onClick={() => onMetricClick && onMetricClick(skill.skill, skill)}>
                <div className="skill-name">{skill.skill}</div>
                <div className="skill-bar">
                  <div 
                    className="skill-fill" 
                    style={{ width: `${skill.value}%` }}
                  ></div>
                </div>
                <div className="skill-value">{skill.value.toFixed(0)}%</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}