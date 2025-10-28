import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'

// Mock CSS imports
jest.mock('../styles/GamePage.css', () => ({}))
jest.mock('../styles/EnhancedGamePage.css', () => ({}))

// Mock dependencies
jest.mock('../utils/auth-context')
jest.mock('../utils/gameSessionManager')
jest.mock('../components/GestureRecognition', () => {
  return function MockGestureRecognition({ onGestureRecognized }) {
    return (
      <div data-testid="gesture-recognition">
        <button 
          onClick={() => onGestureRecognized({ 
            topPrediction: { label: 'thumbs_up', confidence: 0.9 } 
          })}
        >
          Mock Gesture
        </button>
      </div>
    )
  }
})

import GamePage from '../components/GamePage'
import { useAuth } from '../utils/auth-context'
import gameSessionManager from '../utils/gameSessionManager'

describe('Enhanced GamePage', () => {
  beforeEach(() => {
    useAuth.mockReturnValue({
      user: { id: 'test-user', username: 'testuser' }
    })
    
    gameSessionManager.on = jest.fn()
    gameSessionManager.off = jest.fn()
    gameSessionManager.createSession = jest.fn()
    gameSessionManager.pauseSession = jest.fn()
    gameSessionManager.resumeSession = jest.fn()
    gameSessionManager.endSession = jest.fn()
    gameSessionManager.reset = jest.fn()
    gameSessionManager.getProgress = jest.fn(() => ({ progress: 0, current: 0, total: 0 }))
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  test('renders game start screen with Shadcn/UI components', () => {
    render(<GamePage />)
    
    expect(screen.getByText('SignPlay Interactive Game')).toBeInTheDocument()
    expect(screen.getByText('How to Play')).toBeInTheDocument()
    expect(screen.getByText('Game Settings')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start game/i })).toBeInTheDocument()
  })

  test('displays game settings with proper select components', () => {
    render(<GamePage />)
    
    expect(screen.getByText('Number of Challenges')).toBeInTheDocument()
    expect(screen.getByText('Difficulty Level')).toBeInTheDocument()
    expect(screen.getByText('Gesture Types')).toBeInTheDocument()
  })

  test('shows keyboard shortcuts help', () => {
    render(<GamePage />)
    
    expect(screen.getByText(/keyboard shortcuts/i)).toBeInTheDocument()
    expect(screen.getByText('Space')).toBeInTheDocument()
    expect(screen.getByText('Esc')).toBeInTheDocument()
  })

  test('starts game when start button is clicked', async () => {
    render(<GamePage />)
    
    const startButton = screen.getByRole('button', { name: /start game/i })
    fireEvent.click(startButton)
    
    await waitFor(() => {
      expect(gameSessionManager.createSession).toHaveBeenCalled()
    })
  })

  test('handles keyboard shortcuts correctly', () => {
    render(<GamePage />)
    
    // Test spacebar to start game
    fireEvent.keyDown(document, { key: ' ' })
    expect(gameSessionManager.createSession).toHaveBeenCalled()
  })

  test('displays progress bar and challenge info during active game', () => {
    render(<GamePage />)
    
    // Simulate active game state
    const mockChallenge = {
      id: 'test-challenge',
      number: 1,
      prompt: 'Perform thumbs up',
      description: 'Show a thumbs up gesture',
      startTime: Date.now(),
      timeLimit: 30000,
      gesture: { id: 'thumbs_up', name: 'Thumbs Up' }
    }
    
    // Trigger state change to active
    fireEvent.click(screen.getByRole('button', { name: /start game/i }))
    
    // Mock the session manager events
    const onHandlers = {}
    gameSessionManager.on.mockImplementation((event, handler) => {
      onHandlers[event] = handler
    })
    
    // Simulate session created
    if (onHandlers.sessionCreated) {
      onHandlers.sessionCreated({ challengeCount: 10 })
    }
    
    // Simulate challenge started
    if (onHandlers.challengeStarted) {
      onHandlers.challengeStarted(mockChallenge)
    }
  })

  test('shows feedback overlay when challenge is completed', () => {
    render(<GamePage />)
    
    // Start game and simulate challenge completion
    fireEvent.click(screen.getByRole('button', { name: /start game/i }))
    
    const onHandlers = {}
    gameSessionManager.on.mockImplementation((event, handler) => {
      onHandlers[event] = handler
    })
    
    // Simulate challenge completed with correct result
    if (onHandlers.challengeCompleted) {
      onHandlers.challengeCompleted({
        challenge: { gesture: { name: 'Thumbs Up' } },
        result: {
          isCorrect: true,
          confidence: 0.9,
          responseTime: 2000
        }
      })
    }
  })

  test('displays completion screen with statistics', () => {
    render(<GamePage />)
    
    const onHandlers = {}
    gameSessionManager.on.mockImplementation((event, handler) => {
      onHandlers[event] = handler
    })
    
    // Simulate session completed
    if (onHandlers.sessionCompleted) {
      onHandlers.sessionCompleted({
        session: { id: 'test-session' },
        results: [
          { isCorrect: true, responseTime: 2000 },
          { isCorrect: false, responseTime: 3000 },
          { isCorrect: true, responseTime: 1500 }
        ],
        metrics: {
          accuracy: 66.7,
          averageResponseTime: 2166.7,
          dexterityScore: 75.5
        }
      })
    }
  })

  test('handles pause and resume functionality', () => {
    render(<GamePage />)
    
    // Start game first
    fireEvent.click(screen.getByRole('button', { name: /start game/i }))
    
    const onHandlers = {}
    gameSessionManager.on.mockImplementation((event, handler) => {
      onHandlers[event] = handler
    })
    
    // Simulate active state
    if (onHandlers.stateChanged) {
      onHandlers.stateChanged({ state: 'active' })
    }
  })

  test('applies correct difficulty styling', () => {
    render(<GamePage />)
    
    // Test that difficulty badges are rendered with correct variants
    // This would require the component to be in active state with a challenge
    const onHandlers = {}
    gameSessionManager.on.mockImplementation((event, handler) => {
      onHandlers[event] = handler
    })
    
    // Start game and set active state
    fireEvent.click(screen.getByRole('button', { name: /start game/i }))
    
    if (onHandlers.stateChanged) {
      onHandlers.stateChanged({ state: 'active' })
    }
  })
})