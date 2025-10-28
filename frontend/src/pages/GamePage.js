"use client"

import { useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import PhaserGame from "../components/PhaserGame"
import MediaPipeHands from "../components/MediaPipeHands"
import { sessionAPI } from "../utils/api"
import "../styles/GamePage.css"

function GamePage({ user }) {
  const [gameStarted, setGameStarted] = useState(false)
  const [gameEnded, setGameEnded] = useState(false)
  const [sessionId, setSessionId] = useState(null)
  const [gameResults, setGameResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const detectedGestureRef = useRef(null)

  const startGame = async () => {
    setLoading(true)
    try {
      const response = await sessionAPI.create(user.id)
      setSessionId(response.data.session_id)
      setGameStarted(true)
    } catch (error) {
      console.error("Error starting game:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleGameEnd = async (results) => {
    setGameEnded(true)
    setGameResults(results)

    // Save game results to backend
    try {
      await sessionAPI.update(sessionId, {
        accuracy: results.accuracy,
        reaction_time: 1.5, // Average reaction time
        steadiness: 0.8, // Placeholder steadiness score
      })
    } catch (error) {
      console.error("Error saving game results:", error)
    }
  }

  const handleLandmarksDetected = (landmarks) => {
    // Process landmarks for gesture recognition
    detectedGestureRef.current = landmarks
  }

  const playAgain = () => {
    setGameStarted(false)
    setGameEnded(false)
    setGameResults(null)
    setSessionId(null)
  }

  return (
    <div className="game-container">
      <div className="header">
        <button className="btn btn-secondary" onClick={() => navigate("/dashboard")}>
          ← Back
        </button>
        <h1>Numbers Game</h1>
      </div>

      <div className="container">
        {!gameStarted ? (
          <div className="game-card">
            <h2>Ready to Play?</h2>
            <p>Show your fingers to answer math questions!</p>
            <p className="instructions">
              The game will display math questions. Answer by showing the correct number of fingers to the camera.
            </p>
            <button className="btn btn-primary" onClick={startGame} disabled={loading}>
              {loading ? "Starting..." : "Start Game"}
            </button>
          </div>
        ) : gameEnded ? (
          <div className="game-card">
            <h2>Game Over!</h2>
            <div className="results">
              <div className="result-item">
                <span>Final Score:</span>
                <span className="result-value">{gameResults.score}</span>
              </div>
              <div className="result-item">
                <span>Accuracy:</span>
                <span className="result-value">{(gameResults.accuracy * 100).toFixed(1)}%</span>
              </div>
              <div className="result-item">
                <span>Questions Answered:</span>
                <span className="result-value">{gameResults.questionsAnswered}</span>
              </div>
              <div className="result-item">
                <span>Correct Answers:</span>
                <span className="result-value">{gameResults.correctAnswers}</span>
              </div>
            </div>
            <div className="button-group">
              <button className="btn btn-primary" onClick={playAgain}>
                Play Again
              </button>
              <button className="btn btn-secondary" onClick={() => navigate("/progress")}>
                View Progress
              </button>
            </div>
          </div>
        ) : (
          <div className="game-wrapper">
            <div className="game-main">
              <PhaserGame onGameEnd={handleGameEnd} sessionId={sessionId} />
            </div>
            <div className="game-side">
              <MediaPipeHands onLandmarksDetected={handleLandmarksDetected} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default GamePage
