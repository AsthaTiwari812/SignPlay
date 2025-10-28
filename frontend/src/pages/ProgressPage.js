"use client"

import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import ProgressChart from "../components/ProgressChart"
import { progressAPI } from "../utils/api"
import "../styles/ProgressPage.css"

function ProgressPage({ user }) {
  const [progress, setProgress] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const navigate = useNavigate()

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const response = await progressAPI.getProgress(user.id)
        setProgress(response.data)
      } catch (err) {
        setError("Failed to load progress data")
        console.error("Error fetching progress:", err)
      } finally {
        setLoading(false)
      }
    }

    fetchProgress()
  }, [user.id])

  const calculateTrend = (current, previous) => {
    if (!previous) return 0
    return ((current - previous) / previous) * 100
  }

  return (
    <div className="progress-container">
      <div className="header">
        <button className="btn btn-secondary" onClick={() => navigate("/dashboard")}>
          ← Back
        </button>
        <h1>Your Progress</h1>
      </div>

      <div className="container">
        {loading ? (
          <p className="loading">Loading progress...</p>
        ) : error ? (
          <p className="error">{error}</p>
        ) : progress ? (
          <>
            {/* Stats Overview */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-header">
                  <h3>Average Accuracy</h3>
                  <span className="stat-icon">🎯</span>
                </div>
                <p className="stat-value">{(progress.stats?.avg_accuracy * 100).toFixed(1)}%</p>
                <p className="stat-label">of questions answered correctly</p>
              </div>

              <div className="stat-card">
                <div className="stat-header">
                  <h3>Dexterity Score</h3>
                  <span className="stat-icon">✋</span>
                </div>
                <p className="stat-value">{progress.stats?.avg_dexterity_score?.toFixed(1)}</p>
                <p className="stat-label">composite skill score</p>
              </div>

              <div className="stat-card">
                <div className="stat-header">
                  <h3>Total Sessions</h3>
                  <span className="stat-icon">📊</span>
                </div>
                <p className="stat-value">{progress.stats?.total_sessions}</p>
                <p className="stat-label">games played</p>
              </div>

              <div className="stat-card">
                <div className="stat-header">
                  <h3>Best Score</h3>
                  <span className="stat-icon">🏆</span>
                </div>
                <p className="stat-value">{progress.stats?.max_dexterity_score?.toFixed(1)}</p>
                <p className="stat-label">personal best</p>
              </div>
            </div>

            {/* Chart */}
            <div className="chart-container">
              <div className="chart-card">
                <ProgressChart sessions={progress.sessions} />
              </div>
            </div>

            {/* Recent Sessions */}
            <div className="sessions-container">
              <h2>Recent Sessions</h2>
              <div className="sessions-list">
                {progress.sessions && progress.sessions.length > 0 ? (
                  progress.sessions.slice(0, 5).map((session, index) => (
                    <div key={session.id} className="session-item">
                      <div className="session-number">#{index + 1}</div>
                      <div className="session-details">
                        <p className="session-date">{new Date(session.session_date).toLocaleDateString()}</p>
                        <div className="session-metrics">
                          <span className="metric">Accuracy: {(session.accuracy * 100).toFixed(1)}%</span>
                          <span className="metric">Score: {session.dexterity_score?.toFixed(1)}</span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="no-sessions">No sessions yet. Start playing to see your progress!</p>
                )}
              </div>
            </div>

            {/* Recommendations */}
            <div className="recommendations-container">
              <h2>Tips for Improvement</h2>
              <div className="tips-grid">
                <div className="tip-card">
                  <h4>Practice Regularly</h4>
                  <p>Play the game daily to improve your gesture recognition and hand steadiness.</p>
                </div>
                <div className="tip-card">
                  <h4>Capture More Gestures</h4>
                  <p>Record more gesture samples to train a more accurate AI model.</p>
                </div>
                <div className="tip-card">
                  <h4>Good Lighting</h4>
                  <p>Ensure good lighting conditions for better hand detection accuracy.</p>
                </div>
                <div className="tip-card">
                  <h4>Clear Hand Visibility</h4>
                  <p>Keep your hand clearly visible to the camera during gameplay.</p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <p>No progress data available</p>
        )}
      </div>
    </div>
  )
}

export default ProgressPage
