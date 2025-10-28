"use client"
import { useNavigate } from "react-router-dom"
import "../styles/DashboardPage.css"

function DashboardPage({ user, onLogout }) {
  const navigate = useNavigate()

  const handleLogout = () => {
    onLogout()
    navigate("/login")
  }

  return (
    <div className="dashboard-container">
      <div className="header">
        <h1>Welcome, {user.username}!</h1>
        <button className="btn btn-danger" onClick={handleLogout}>
          Logout
        </button>
      </div>

      <div className="container">
        <div className="dashboard-grid">
          <div className="dashboard-card" onClick={() => navigate("/capture")}>
            <div className="card-icon">📹</div>
            <h2>Capture Gestures</h2>
            <p>Record hand gestures to train the AI model</p>
          </div>

          <div className="dashboard-card" onClick={() => navigate("/game")}>
            <div className="card-icon">🎮</div>
            <h2>Play Game</h2>
            <p>Test your gesture recognition skills</p>
          </div>

          <div className="dashboard-card" onClick={() => navigate("/progress")}>
            <div className="card-icon">📊</div>
            <h2>View Progress</h2>
            <p>Track your dexterity score and improvements</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage
