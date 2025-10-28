"use client"

import { useEffect, useRef } from "react"
import Phaser from "phaser"

function PhaserGame({ onGameEnd, sessionId }) {
  const gameRef = useRef(null)

  useEffect(() => {
    const config = {
      type: Phaser.AUTO,
      width: 800,
      height: 600,
      parent: gameRef.current,
      physics: {
        default: "arcade",
        arcade: {
          gravity: { y: 0 },
          debug: false,
        },
      },
      scene: {
        preload: preload,
        create: create,
        update: update,
      },
    }

    const game = new Phaser.Game(config)

    function preload() {
      // Preload assets if needed
    }

    function create() {
      

      // Game state
      this.gameState = {
        score: 0,
        level: 1,
        questionsAnswered: 0,
        correctAnswers: 0,
        currentQuestion: null,
        sessionId: sessionId,
      }

      // Background
      this.add.rectangle(400, 300, 800, 600, 0x667eea)

      // Title
      this.add
        .text(400, 50, "Numbers Game", {
          fontSize: "32px",
          fill: "#fff",
          align: "center",
        })
        .setOrigin(0.5)

      // Score display
      this.scoreText = this.add.text(50, 100, "Score: 0", {
        fontSize: "24px",
        fill: "#fff",
      })

      // Question display
      this.questionText = this.add
        .text(400, 200, "", {
          fontSize: "48px",
          fill: "#fff",
          align: "center",
        })
        .setOrigin(0.5)

      // Gesture display
      this.gestureText = this.add
        .text(400, 350, "Waiting for gesture...", {
          fontSize: "28px",
          fill: "#ffff00",
          align: "center",
        })
        .setOrigin(0.5)

      // Feedback text
      this.feedbackText = this.add
        .text(400, 450, "", {
          fontSize: "24px",
          fill: "#fff",
          align: "center",
        })
        .setOrigin(0.5)

      // Generate first question
      generateQuestion(this)

      // Simulate gesture input (in real app, this would come from MediaPipe)
      this.time.delayedCall(3000, () => {
        simulateGestureInput(this)
      })
    }

    function update() {
      // Update loop
    }

    function generateQuestion(scene) {
      const num1 = Phaser.Math.Between(1, 10)
      const num2 = Phaser.Math.Between(1, 10)
      const operation = Phaser.Utils.Array.GetRandom(["+", "-"])

      let answer
      if (operation === "+") {
        answer = num1 + num2
      } else {
        answer = Math.max(num1 - num2, 0)
      }

      scene.gameState.currentQuestion = {
        question: `${num1} ${operation} ${num2} = ?`,
        answer: answer,
        startTime: Date.now(),
      }

      scene.questionText.setText(scene.gameState.currentQuestion.question)
      scene.gestureText.setText("Show your fingers...")
      scene.feedbackText.setText("")
    }

    function simulateGestureInput(scene) {
      // Simulate random gesture (0-10 fingers)
      const detectedGesture = Phaser.Math.Between(0, 10)
      const correctAnswer = scene.gameState.currentQuestion.answer
      const responseTime = (Date.now() - scene.gameState.currentQuestion.startTime) / 1000

      scene.gestureText.setText(`Detected: ${detectedGesture} fingers`)

      const isCorrect = detectedGesture === correctAnswer

      if (isCorrect) {
        scene.gameState.correctAnswers++
        scene.gameState.score += 10
        scene.feedbackText.setText("Correct!")
        scene.feedbackText.setColor("#00ff00")

        // Confetti effect
        createConfetti(scene)
      } else {
        scene.feedbackText.setText(`Wrong! Answer was ${correctAnswer}`)
        scene.feedbackText.setColor("#ff6b6b")
      }

      scene.gameState.questionsAnswered++
      scene.scoreText.setText(`Score: ${scene.gameState.score}`)

      // Next question after delay
      if (scene.gameState.questionsAnswered < 5) {
        scene.time.delayedCall(2000, () => {
          generateQuestion(scene)
          scene.time.delayedCall(3000, () => {
            simulateGestureInput(scene)
          })
        })
      } else {
        // Game over
        scene.time.delayedCall(2000, () => {
          endGame(scene)
        })
      }
    }

    function createConfetti(scene) {
      const particles = scene.add.particles(0xffff00)
      const emitter = particles.createEmitter({
        speed: { min: -200, max: 200 },
        angle: { min: 240, max: 300 },
        scale: { start: 1, end: 0 },
        lifespan: 600,
        gravityY: 300,
      })

      emitter.explode(20, 400, 300)
    }

    function endGame(scene) {
      const accuracy = (scene.gameState.correctAnswers / scene.gameState.questionsAnswered) * 100

      scene.questionText.setText("Game Over!")
      scene.gestureText.setText(`Final Score: ${scene.gameState.score}`)
      scene.feedbackText.setText(`Accuracy: ${accuracy.toFixed(1)}%`)

      if (onGameEnd) {
        onGameEnd({
          score: scene.gameState.score,
          accuracy: accuracy / 100,
          questionsAnswered: scene.gameState.questionsAnswered,
          correctAnswers: scene.gameState.correctAnswers,
        })
      }
    }

    return () => {
      game.destroy(true)
    }
  }, [onGameEnd, sessionId])

  return <div ref={gameRef} style={{ width: "100%", height: "600px" }} />
}

export default PhaserGame
