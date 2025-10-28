"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/utils/auth-context"
import { statisticsAPI } from "@/utils/api"
import { ErrorHandler } from "@/utils/errorHandler"
import progressSync from "@/utils/progressSync"
import ProgressCharts from "./ProgressCharts"
import PerformanceMetrics from "./PerformanceMetrics"
import TrendAnalysis from "./TrendAnalysis"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { 
  Download, 
  Share2, 
  Filter, 
  Calendar, 
  TrendingUp, 
  RefreshCw, 
  BarChart3,
  Target,
  Zap,
  Trophy,
  ArrowLeft,
  FileText,
  FileSpreadsheet,
  FileJson,
  Gamepad2
} from "lucide-react"

export default function ProgressPage() {
  const [stats, setStats] = useState(null)
  const [sessions, setSessions] = useState([])
  const [achievements, setAchievements] = useState(null)
  const [trends, setTrends] = useState([])
  const [historical, setHistorical] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [timeRange, setTimeRange] = useState('30') // days
  const [viewMode, setViewMode] = useState('overview') // overview, detailed, mobile
  const [selectedMetric, setSelectedMetric] = useState(null)
  const [exportFormat, setExportFormat] = useState('json')
  const [isMobile, setIsMobile] = useState(false)
  const { user } = useAuth()

  useEffect(() => {
    if (user) {
      fetchProgress()
    }
  }, [user, timeRange])

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768)
      setViewMode(window.innerWidth <= 768 ? 'mobile' : 'overview')
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  const fetchProgress = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Force sync any pending data before fetching
      await progressSync.forceSyncAll()
      
      // Fetch comprehensive statistics data using progress sync utility
      const [progressData, achievementsData, trendsData] = await Promise.all([
        progressSync.getProgressData(timeRange),
        progressSync.getAchievementData(),
        progressSync.getTrendsData(parseInt(timeRange))
      ])

      setStats(progressData.stats)
      setSessions(progressData.sessions)
      setHistorical(progressData.historical)
      setAchievements(achievementsData)
      setTrends(trendsData.trends)
    } catch (err) {
      const handled = ErrorHandler.handle(err, 'fetchProgress')
      console.error("Error fetching progress:", err)
      setError(handled.message)
    } finally {
      setLoading(false)
    }
  }

  const handleTimeRangeChange = (range) => {
    setTimeRange(range)
  }

  const handleExportData = async (format = 'json') => {
    try {
      const exportData = {
        user: {
          username: user.username,
          exportDate: new Date().toISOString()
        },
        timeRange,
        statistics: stats,
        sessions: sessions.map(session => ({
          ...session,
          createdAt: session.createdAt
        })),
        achievements,
        trends,
        historical
      }

      let content, filename, mimeType

      switch (format) {
        case 'csv':
          content = convertToCSV(sessions)
          filename = `signplay-progress-${new Date().toISOString().split('T')[0]}.csv`
          mimeType = 'text/csv'
          break
        case 'pdf':
          // For PDF, we'll create a simple text-based report
          content = generatePDFReport(exportData)
          filename = `signplay-progress-${new Date().toISOString().split('T')[0]}.txt`
          mimeType = 'text/plain'
          break
        default:
          content = JSON.stringify(exportData, null, 2)
          filename = `signplay-progress-${new Date().toISOString().split('T')[0]}.json`
          mimeType = 'application/json'
      }

      const blob = new Blob([content], { type: mimeType })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Export failed:', error)
      alert('Export failed. Please try again.')
    }
  }

  const convertToCSV = (sessions) => {
    const headers = ['Date', 'Accuracy (%)', 'Reaction Time (ms)', 'Steadiness', 'Dexterity Score']
    const rows = sessions.map(session => [
      new Date(session.createdAt).toLocaleDateString(),
      (session.accuracy || 0).toFixed(1),
      (session.reactionTime || 0).toFixed(0),
      (session.steadiness || 0).toFixed(1),
      (session.dexterityScore || 0).toFixed(0)
    ])
    
    return [headers, ...rows].map(row => row.join(',')).join('\n')
  }

  const generatePDFReport = (data) => {
    return `
SignPlay Progress Report
Generated: ${new Date().toLocaleDateString()}
User: ${data.user.username}
Time Range: ${timeRange} days

PERFORMANCE SUMMARY
==================
Total Sessions: ${data.statistics?.total_sessions || 0}
Average Accuracy: ${(data.statistics?.avg_accuracy || 0).toFixed(1)}%
Average Reaction Time: ${(data.statistics?.avg_reaction_time || 0).toFixed(0)}ms
Average Steadiness: ${(data.statistics?.avg_steadiness || 0).toFixed(1)}
Average Dexterity Score: ${(data.statistics?.avg_dexterity_score || 0).toFixed(0)}

RECENT SESSIONS
===============
${data.sessions.slice(0, 10).map(session => 
  `${new Date(session.createdAt).toLocaleDateString()} - Accuracy: ${(session.accuracy || 0).toFixed(1)}%, Reaction: ${(session.reactionTime || 0).toFixed(0)}ms, Dexterity: ${(session.dexterityScore || 0).toFixed(0)}`
).join('\n')}

ACHIEVEMENTS
============
${data.achievements?.achievements?.map(achievement => 
  `${achievement.title}: ${achievement.description}`
).join('\n') || 'No achievements yet'}
    `.trim()
  }

  const handleMetricDrillDown = (metric, data) => {
    setSelectedMetric({ metric, data })
    setViewMode('detailed')
  }

  const handleShareProgress = async () => {
    if (navigator.share && stats) {
      try {
        await navigator.share({
          title: 'My SignPlay Progress',
          text: `I've completed ${stats.total_sessions || 0} sessions with ${(stats.avg_accuracy || 0).toFixed(1)}% average accuracy!`,
          url: window.location.href
        })
      } catch (error) {
        // Fallback to clipboard
        const shareText = `Check out my SignPlay progress: ${stats.total_sessions || 0} sessions completed with ${(stats.avg_accuracy || 0).toFixed(1)}% average accuracy! 🎯`
        navigator.clipboard.writeText(shareText)
        alert('Progress shared to clipboard!')
      }
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto py-8 px-4 max-w-6xl">
        <div className="space-y-6">
          <Skeleton className="h-12 w-64" />
          <div className="grid gap-4 md:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                <CardContent className="pt-6">
                  <Skeleton className="h-8 w-16 mb-2" />
                  <Skeleton className="h-4 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardContent className="pt-6">
              <Skeleton className="h-64 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto py-8 px-4 max-w-6xl">
        <Card className="border-red-200 dark:border-red-800">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400">Unable to load progress data</CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button onClick={fetchProgress} variant="outline">
              <RefreshCw className="mr-2 h-4 w-4" />
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!stats || sessions.length === 0) {
    return (
      <div className="container mx-auto py-8 px-4 max-w-6xl">
        <div className="text-center space-y-6">
          <h1 className="text-3xl font-bold">Your Progress Dashboard</h1>
          
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center space-y-4">
                <div className="w-24 h-24 bg-muted rounded-full flex items-center justify-center">
                  <BarChart3 className="h-12 w-12 text-muted-foreground" />
                </div>
                <div className="text-center">
                  <h3 className="text-lg font-semibold mb-2">No progress data yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Start playing games to see your learning progress and performance analytics!
                  </p>
                  <Button onClick={() => window.location.href = '/game'}>
                    <Gamepad2 className="mr-2 h-4 w-4" />
                    Start Playing
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8 space-y-4 lg:space-y-0">
        <div>
          <h1 className="text-3xl font-bold mb-2">Your Progress Dashboard</h1>
          <p className="text-muted-foreground">
            Track your learning progress and performance analytics
          </p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-4">
          {/* View Mode Selector */}
          {!isMobile && (
            <div className="flex rounded-lg border">
              <Button
                variant={viewMode === 'overview' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('overview')}
                className="rounded-r-none"
              >
                <TrendingUp className="mr-2 h-4 w-4" />
                Overview
              </Button>
              <Button
                variant={viewMode === 'detailed' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('detailed')}
                className="rounded-l-none"
              >
                <Filter className="mr-2 h-4 w-4" />
                Detailed
              </Button>
            </div>
          )}
          
          {/* Time Range Selector */}
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <Select value={timeRange} onValueChange={handleTimeRangeChange}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 3 months</SelectItem>
                <SelectItem value="365">Last year</SelectItem>
                <SelectItem value="all">All time</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleShareProgress}
            >
              <Share2 className="mr-2 h-4 w-4" />
              {!isMobile && 'Share'}
            </Button>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Download className="mr-2 h-4 w-4" />
                  {!isMobile && 'Export'}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => handleExportData('json')}>
                  <FileJson className="mr-2 h-4 w-4" />
                  Export as JSON
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportData('csv')}>
                  <FileSpreadsheet className="mr-2 h-4 w-4" />
                  Export as CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExportData('pdf')}>
                  <FileText className="mr-2 h-4 w-4" />
                  Export as Report
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {selectedMetric && viewMode === 'detailed' && (
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedMetric(null)
                  setViewMode(isMobile ? 'mobile' : 'overview')
                }}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Overview
              </Button>
              <CardTitle>Detailed View: {selectedMetric.metric}</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ProgressCharts 
              sessions={sessions} 
              stats={stats} 
              focusMetric={selectedMetric.metric}
              drillDown={true}
            />
          </CardContent>
        </Card>
      )}

      {(!selectedMetric || viewMode !== 'detailed') && (
        <>
          <PerformanceMetrics 
            stats={stats} 
            onMetricClick={handleMetricDrillDown}
            isMobile={isMobile}
          />
          
          {(viewMode === 'overview' || isMobile) && (
            <div className="charts-section">
              <ProgressCharts 
                sessions={sessions} 
                stats={stats} 
                onMetricClick={handleMetricDrillDown}
                isMobile={isMobile}
              />
            </div>
          )}

          {!isMobile && (
            <div className="analysis-section">
              <TrendAnalysis sessions={sessions} trends={trends} historical={historical} />
            </div>
          )}
        </>
      )}

      {achievements && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Achievements & Milestones
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {achievements.currentStreak > 0 && (
              <Card className="border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="text-4xl">🔥</div>
                    <div>
                      <h4 className="text-lg font-semibold text-orange-700 dark:text-orange-300">
                        {achievements.currentStreak} Day Streak!
                      </h4>
                      <p className="text-orange-600 dark:text-orange-400">Keep up the great work!</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {achievements.achievements.map((achievement, index) => (
                <Card key={index} className={`border-2 ${
                  achievement.level === 'gold' ? 'border-yellow-400 bg-yellow-50 dark:bg-yellow-950' :
                  achievement.level === 'silver' ? 'border-gray-400 bg-gray-50 dark:bg-gray-950' :
                  'border-orange-400 bg-orange-50 dark:bg-orange-950'
                }`}>
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-3">
                      <div className="text-2xl">
                        {achievement.level === 'gold' && '🏆'}
                        {achievement.level === 'silver' && '🥈'}
                        {achievement.level === 'bronze' && '🥉'}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold mb-1">{achievement.title}</h4>
                        <p className="text-sm text-muted-foreground mb-2">{achievement.description}</p>
                        {achievement.value && (
                          <Badge variant="secondary">
                            {achievement.type === 'accuracy' && `${achievement.value.toFixed(1)}%`}
                            {achievement.type === 'speed' && `${achievement.value.toFixed(0)}ms`}
                            {achievement.type === 'streak' && `${achievement.value} days`}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Separator />

            <div className="space-y-4">
              <h4 className="font-semibold">Session Milestones</h4>
              <div className="space-y-3">
                {achievements.milestones.slice(-5).map((milestone, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <Badge variant="default" className="bg-green-600">✓</Badge>
                    <span className="text-sm">{milestone.title}</span>
                  </div>
                ))}
                
                {/* Show next milestone */}
                {(() => {
                  const nextMilestones = [1, 5, 10, 25, 50, 100, 250, 500, 1000]
                  const currentSessions = achievements.totalSessions
                  const nextMilestone = nextMilestones.find(m => m > currentSessions)
                  
                  if (nextMilestone) {
                    const progress = (currentSessions / nextMilestone) * 100
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Badge variant="outline">⏳</Badge>
                            <span className="text-sm">{nextMilestone} Sessions</span>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {currentSessions}/{nextMilestone}
                          </span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div 
                            className="bg-primary h-2 rounded-full transition-all duration-300" 
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    )
                  }
                  return null
                })()}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recent Sessions</CardTitle>
          <CardDescription>
            Your latest game sessions and performance metrics
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {sessions.slice(0, 10).map((session) => (
              <Card key={session._id} className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      {new Date(session.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                  
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline" className="flex items-center gap-1">
                      <Target className="h-3 w-3" />
                      {session.accuracy?.toFixed(1) || 0}% Accuracy
                    </Badge>
                    <Badge variant="outline" className="flex items-center gap-1">
                      <Zap className="h-3 w-3" />
                      {session.reactionTime?.toFixed(0) || 0}ms
                    </Badge>
                    <Badge variant="outline">
                      Steadiness: {session.steadiness?.toFixed(1) || 0}
                    </Badge>
                    <Badge variant="secondary" className="flex items-center gap-1">
                      <Trophy className="h-3 w-3" />
                      {session.dexterityScore?.toFixed(0) || 0}
                    </Badge>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          
          {sessions.length > 10 && (
            <div className="mt-4 text-center">
              <Button variant="outline" onClick={() => setTimeRange('all')}>
                View All Sessions
              </Button>
            </div>
          )}
          
          {sessions.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Gamepad2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No sessions found for the selected time range</p>
              <p className="text-sm">Try selecting a different time period or start playing games</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
