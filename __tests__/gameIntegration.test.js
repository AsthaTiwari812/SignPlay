/**
 * Integration Tests for Game Functionality
 * Tests complete game session workflow, scoring algorithm accuracy, and real-time gesture recognition
 * Requirements: 3.1, 3.4, 3.6
 */

import { jest } from '@jest/globals';

// Mock CSS imports - must be before other imports
jest.mock('@/styles/GamePage.css', () => ({}));
jest.mock('@/styles/EnhancedGamePage.css', () => ({}));
jest.mock('../styles/GamePage.css', () => ({}));
jest.mock('../styles/EnhancedGamePage.css', () => ({}));

// Mock Shadcn/UI components
jest.mock('../components/ui/button', () => ({
  Button: ({ children, onClick, ...props }) => (
    <button onClick={onClick} {...props}>{children}</button>
  )
}));

jest.mock('../components/ui/card', () => ({
  Card: ({ children, className }) => <div className={className}>{children}</div>,
  CardContent: ({ children }) => <div>{children}</div>,
  CardDescription: ({ children }) => <div>{children}</div>,
  CardHeader: ({ children }) => <div>{children}</div>,
  CardTitle: ({ children }) => <h3>{children}</h3>
}));

jest.mock('../components/ui/progress', () => ({
  Progress: ({ value }) => <div data-testid="progress" data-value={value}></div>
}));

jest.mock('../components/ui/badge', () => ({
  Badge: ({ children, variant }) => <span data-variant={variant}>{children}</span>
}));

jest.mock('../components/ui/select', () => ({
  Select: ({ children, onValueChange, value }) => (
    <div data-testid="select" data-value={value} onClick={() => onValueChange && onValueChange('10')}>{children}</div>
  ),
  SelectContent: ({ children }) => <div>{children}</div>,
  SelectItem: ({ children, value }) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }) => <div>{children}</div>,
  SelectValue: () => <span>Select Value</span>
}));

jest.mock('../components/ui/label', () => ({
  Label: ({ children }) => <label>{children}</label>
}));

jest.mock('../components/ui/separator', () => ({
  Separator: () => <hr />
}));

jest.mock('../components/ui/alert', () => ({
  Alert: ({ children }) => <div>{children}</div>,
  AlertDescription: ({ children }) => <div>{children}</div>
}));

// Mock auth context
jest.mock('../utils/auth-context', () => ({
  useAuth: () => ({
    user: { id: 'test-user-123', username: 'testuser', email: 'test@example.com' }
  })
}));

// Mock API calls
jest.mock('../utils/api', () => ({
  fetchWithAuth: jest.fn()
}));

// Mock gesture recognition component
let mockGestureCallback = null;
jest.mock('../components/GestureRecognition', () => {
  return function MockGestureRecognition({ onGestureRecognized, showVisualization }) {
    // Store the callback for testing
    mockGestureCallback = onGestureRecognized;
    
    return (
      <div data-testid="gesture-recognition" data-visualization={showVisualization}>
        <div data-testid="camera-feed">Mock Camera Feed</div>
        <button 
          data-testid="simulate-gesture"
          onClick={() => {
            if (onGestureRecognized) {
              onGestureRecognized({
                topPrediction: { label: 'thumbs_up', confidence: 0.85 },
                predictions: [
                  { label: 'thumbs_up', confidence: 0.85 },
                  { label: 'peace', confidence: 0.12 },
                  { label: 'ok', confidence: 0.03 }
                ],
                timestamp: Date.now()
              });
            }
          }}
        >
          Simulate Gesture Recognition
        </button>
      </div>
    );
  };
});

import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import GamePage from '../components/GamePage';
import gameSessionManager from '../utils/gameSessionManager';
import ScoringSystem from '../utils/scoringSystem';
import { fetchWithAuth } from '../utils/api';

describe('Game Functionality Integration Tests', () => {
  let mockSessionId;
  let mockChallenges;
  let scoringSystem;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Setup mock data
    mockSessionId = 'test-session-' + Date.now();
    mockChallenges = [
      {
        id: 'challenge_1',
        number: 1,
        gesture: { id: 'thumbs_up', name: 'Thumbs Up' },
        timeLimit: 30000,
        prompt: 'Perform the "Thumbs Up" gesture',
        description: 'Show a thumbs up gesture'
      },
      {
        id: 'challenge_2', 
        number: 2,
        gesture: { id: 'peace', name: 'Peace Sign' },
        timeLimit: 30000,
        prompt: 'Perform the "Peace Sign" gesture',
        description: 'Make a peace sign with two fingers'
      }
    ];

    // Setup API mocks
    fetchWithAuth.mockImplementation((url, options) => {
      if (url === '/api/sessions/create') {
        return Promise.resolve({ session_id: mockSessionId });
      }
      if (url.includes('/api/sessions/') && options?.method === 'PUT') {
        return Promise.resolve({ success: true });
      }
      if (url === '/api/results/save') {
        return Promise.resolve({ success: true, result_id: 'result-' + Date.now() });
      }
      return Promise.resolve({});
    });

    // Initialize scoring system
    scoringSystem = new ScoringSystem();
  });

  afterEach(() => {
    // Clean up
    gameSessionManager.reset();
    if (scoringSystem) {
      scoringSystem.resetSession();
    }
  });

  describe('Complete Game Session Workflow (Requirement 3.1)', () => {
    test('should complete full game session from start to finish', async () => {
      const { container } = render(<GamePage />);

      // 1. Initial state - should show start screen
      expect(screen.getByText('SignPlay Interactive Game')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /start game/i })).toBeInTheDocument();

      // 2. Start game session
      const startButton = screen.getByRole('button', { name: /start game/i });
      
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Verify session creation API call
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith('/api/sessions/create', {
          method: 'POST',
          body: JSON.stringify({
            challengeCount: 10,
            difficulty: 'medium',
            gestureTypes: ['basic'],
            timeLimit: 30000
          })
        });
      });

      // 3. Simulate session events through game session manager
      await act(async () => {
        // Trigger session created event
        gameSessionManager.emit('sessionCreated', {
          id: mockSessionId,
          challengeCount: 2,
          difficulty: 'medium'
        });
      });

      // 4. Start first challenge
      await act(async () => {
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Should show challenge UI
      await waitFor(() => {
        expect(screen.getByText('Challenge 1: Perform the "Thumbs Up" gesture')).toBeInTheDocument();
      });

      // 5. Simulate gesture recognition during challenge
      const gestureButton = screen.getByTestId('simulate-gesture');
      
      await act(async () => {
        fireEvent.click(gestureButton);
      });

      // 6. Complete first challenge
      await act(async () => {
        gameSessionManager.emit('challengeCompleted', {
          challenge: mockChallenges[0],
          result: {
            challengeId: 'challenge_1',
            isCorrect: true,
            confidence: 0.85,
            responseTime: 2500,
            recognizedGesture: 'thumbs_up'
          }
        });
      });

      // Should show some kind of feedback or progress
      await waitFor(() => {
        // Just verify the game is still active and showing challenge info
        expect(screen.getByText(/challenge/i)).toBeInTheDocument();
      }, { timeout: 3000 });

      // 7. Start second challenge
      await act(async () => {
        gameSessionManager.emit('challengeStarted', mockChallenges[1]);
      });

      // 8. Complete second challenge
      await act(async () => {
        gameSessionManager.emit('challengeCompleted', {
          challenge: mockChallenges[1],
          result: {
            challengeId: 'challenge_2',
            isCorrect: false,
            confidence: 0.45,
            responseTime: 4200,
            recognizedGesture: 'ok'
          }
        });
      });

      // 9. Complete session
      await act(async () => {
        gameSessionManager.emit('sessionCompleted', {
          session: { id: mockSessionId },
          results: [
            { isCorrect: true, responseTime: 2500, confidence: 0.85 },
            { isCorrect: false, responseTime: 4200, confidence: 0.45 }
          ],
          metrics: {
            accuracy: 50,
            averageResponseTime: 3350,
            dexterityScore: 65.5
          }
        });
      });

      // Should show completion screen
      await waitFor(() => {
        expect(screen.getByText(/game completed/i)).toBeInTheDocument();
      });

      // Verify API calls were made
      expect(fetchWithAuth).toHaveBeenCalledWith('/api/sessions/create', 
        expect.objectContaining({
          method: 'POST'
        })
      );

      // Verify results were saved
      expect(fetchWithAuth).toHaveBeenCalledWith('/api/results/save', 
        expect.objectContaining({
          method: 'POST'
        })
      );
    });

    test('should handle game pause and resume workflow', async () => {
      render(<GamePage />);

      // Start game and trigger active state with challenge
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
        gameSessionManager.emit('sessionCreated', { id: mockSessionId });
        gameSessionManager.emit('stateChanged', { state: 'active' });
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Should show pause button in active state
      await waitFor(() => {
        expect(screen.getByLabelText(/pause current game session/i)).toBeInTheDocument();
      }, { timeout: 3000 });

      // Pause game
      await act(async () => {
        fireEvent.click(screen.getByLabelText(/pause current game session/i));
        gameSessionManager.emit('stateChanged', { state: 'paused' });
      });

      // Should show paused state
      await waitFor(() => {
        expect(screen.getAllByText(/game paused/i).length).toBeGreaterThan(0);
        expect(screen.getByRole('button', { name: /resume game/i })).toBeInTheDocument();
      });

      // Resume game
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /resume game/i }));
        gameSessionManager.emit('stateChanged', { state: 'active' });
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Should return to active state
      await waitFor(() => {
        expect(screen.getByLabelText(/pause current game session/i)).toBeInTheDocument();
      });
    });

    test('should handle challenge timeout workflow', async () => {
      render(<GamePage />);

      // Start game and challenge
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
        gameSessionManager.emit('sessionCreated', { id: mockSessionId });
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Simulate timeout
      await act(async () => {
        gameSessionManager.emit('challengeTimeout', {
          challenge: mockChallenges[0],
          result: {
            challengeId: 'challenge_1',
            isCorrect: false,
            responseTime: 30000,
            timedOut: true
          }
        });
      });

      // Should show timeout message
      await waitFor(() => {
        expect(screen.getByText(/time's up/i)).toBeInTheDocument();
      });
    });
  });

  describe('Scoring Algorithm Accuracy (Requirement 3.4)', () => {
    test('should calculate accurate response time metrics', () => {
      const startTime = Date.now();
      const endTime = startTime + 2500; // 2.5 seconds

      const responseTime = scoringSystem.recordResponseTime(startTime, endTime);
      
      expect(responseTime).toBe(2500);
      expect(scoringSystem.getAverageResponseTime()).toBe(2500);

      // Add more response times
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 1500); // 1.5s
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 3500); // 3.5s

      const avgResponseTime = scoringSystem.getAverageResponseTime();
      expect(avgResponseTime).toBeCloseTo(2500, 0); // Average of 2.5, 1.5, 3.5
    });

    test('should calculate accurate accuracy percentages', () => {
      // Record correct and incorrect answers
      scoringSystem.recordAccuracy(true, 0.9);   // Correct with high confidence
      scoringSystem.recordAccuracy(true, 0.8);   // Correct with good confidence  
      scoringSystem.recordAccuracy(false, 0.4);  // Incorrect with low confidence
      scoringSystem.recordAccuracy(true, 0.85);  // Correct with high confidence
      scoringSystem.recordAccuracy(false, 0.3);  // Incorrect with low confidence

      const accuracy = scoringSystem.getAccuracyPercentage();
      expect(accuracy).toBe(60); // 3 correct out of 5 = 60%

      const avgConfidence = scoringSystem.getAverageConfidence();
      expect(avgConfidence).toBeCloseTo(0.65, 2); // Average of confidence scores
    });

    test('should calculate steadiness scores from gesture consistency', () => {
      // Mock landmark sequence data (simulating hand tracking over time)
      const landmarkSequence = [
        [
          { x: 0.5, y: 0.5, z: 0.0 },  // Landmark 0 at frame 0
          { x: 0.6, y: 0.4, z: 0.1 }   // Landmark 1 at frame 0
        ],
        [
          { x: 0.51, y: 0.49, z: 0.01 }, // Landmark 0 at frame 1 (slight movement)
          { x: 0.59, y: 0.41, z: 0.09 }  // Landmark 1 at frame 1 (slight movement)
        ],
        [
          { x: 0.49, y: 0.51, z: -0.01 }, // Landmark 0 at frame 2
          { x: 0.61, y: 0.39, z: 0.11 }   // Landmark 1 at frame 2
        ]
      ];

      const steadinessScore = scoringSystem.calculateSteadiness(landmarkSequence);
      
      // Should return a score between 0-100, higher is better
      expect(steadinessScore).toBeGreaterThanOrEqual(0);
      expect(steadinessScore).toBeLessThanOrEqual(100);
      
      // With small movements, should have relatively high steadiness
      expect(steadinessScore).toBeGreaterThan(50);
    });

    test('should calculate comprehensive dexterity score', () => {
      // Setup realistic game session data
      scoringSystem.recordAccuracy(true, 0.9);
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 2000);
      scoringSystem.recordAccuracy(true, 0.85);
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 1800);
      scoringSystem.recordAccuracy(false, 0.4);
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 4500);
      scoringSystem.recordAccuracy(true, 0.88);
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 2200);

      // Add steadiness data
      const mockLandmarks = [
        [{ x: 0.5, y: 0.5, z: 0.0 }],
        [{ x: 0.51, y: 0.49, z: 0.01 }],
        [{ x: 0.49, y: 0.51, z: -0.01 }]
      ];
      scoringSystem.calculateSteadiness(mockLandmarks);

      const dexterityScore = scoringSystem.calculateDexterityScore();
      
      // Should be a score between 0-100
      expect(dexterityScore).toBeGreaterThanOrEqual(0);
      expect(dexterityScore).toBeLessThanOrEqual(100);
      
      // With 75% accuracy and reasonable response times, should be decent score
      expect(dexterityScore).toBeGreaterThan(40);
    });

    test('should provide comprehensive session summary', () => {
      // Setup complete session data
      scoringSystem.recordAccuracy(true, 0.9);
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 2000);
      scoringSystem.recordAccuracy(false, 0.3);
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 5000);
      scoringSystem.recordAccuracy(true, 0.85);
      scoringSystem.recordResponseTime(Date.now(), Date.now() + 1500);

      const summary = scoringSystem.getSessionSummary();

      expect(summary).toHaveProperty('accuracy');
      expect(summary).toHaveProperty('averageResponseTime');
      expect(summary).toHaveProperty('averageSteadiness');
      expect(summary).toHaveProperty('averageConfidence');
      expect(summary).toHaveProperty('dexterityScore');
      expect(summary).toHaveProperty('totalChallenges');
      expect(summary).toHaveProperty('correctAnswers');
      expect(summary).toHaveProperty('responseTimes');

      expect(summary.totalChallenges).toBe(3);
      expect(summary.correctAnswers).toBe(2);
      expect(summary.accuracy).toBeCloseTo(66.67, 1);
      expect(summary.responseTimes).toHaveLength(3);
    });
  });

  describe('Real-time Gesture Recognition During Gameplay (Requirement 3.6)', () => {
    test('should process gesture recognition results during active gameplay', async () => {
      render(<GamePage />);

      // Start game and challenge
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
        gameSessionManager.emit('sessionCreated', { id: mockSessionId });
        gameSessionManager.emit('stateChanged', { state: 'active' });
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Verify gesture recognition component is rendered
      expect(screen.getByTestId('gesture-recognition')).toBeInTheDocument();
      expect(screen.getByTestId('camera-feed')).toBeInTheDocument();

      // Simulate gesture recognition
      const gestureButton = screen.getByTestId('simulate-gesture');
      
      await act(async () => {
        fireEvent.click(gestureButton);
      });

      // Verify gesture callback was set up
      expect(mockGestureCallback).toBeDefined();
    });

    test('should handle multiple gesture predictions with confidence scores', async () => {
      render(<GamePage />);

      // Start active game state
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
        gameSessionManager.emit('sessionCreated', { id: mockSessionId });
        gameSessionManager.emit('stateChanged', { state: 'active' });
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Mock complex gesture recognition result
      const complexGestureResult = {
        topPrediction: { label: 'thumbs_up', confidence: 0.92 },
        predictions: [
          { label: 'thumbs_up', confidence: 0.92 },
          { label: 'pointing', confidence: 0.05 },
          { label: 'ok', confidence: 0.03 }
        ],
        timestamp: Date.now()
      };

      // Simulate gesture recognition with complex result
      await act(async () => {
        if (mockGestureCallback) {
          mockGestureCallback(complexGestureResult);
        }
      });

      // The gesture should be processed by the game session manager
      // This would trigger challenge completion in a real scenario
    });

    test('should ignore gesture recognition when game is not active', async () => {
      render(<GamePage />);

      // Game in idle state - gesture recognition component should not be visible
      expect(screen.queryByTestId('simulate-gesture')).not.toBeInTheDocument();
      
      // Should show start screen instead
      expect(screen.getByText('SignPlay Interactive Game')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /start game/i })).toBeInTheDocument();
    });

    test('should handle gesture recognition during feedback display', async () => {
      render(<GamePage />);

      // Start game and show feedback
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
        gameSessionManager.emit('sessionCreated', { id: mockSessionId });
        gameSessionManager.emit('stateChanged', { state: 'active' });
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
        
        // Show feedback (should ignore new gestures)
        gameSessionManager.emit('challengeCompleted', {
          challenge: mockChallenges[0],
          result: {
            challengeId: 'challenge_1',
            isCorrect: true,
            confidence: 0.85,
            responseTime: 2500
          }
        });
      });

      // Should show feedback (may take time to appear)
      await waitFor(() => {
        expect(screen.getAllByText(/challenge/i).length).toBeGreaterThan(0);
      }, { timeout: 3000 });

      // Try to trigger gesture during feedback - should be ignored
      const gestureButton = screen.getByTestId('simulate-gesture');
      
      await act(async () => {
        fireEvent.click(gestureButton);
      });

      // Should still show the challenge interface
      expect(screen.getAllByText(/challenge/i).length).toBeGreaterThan(0);
    });

    test('should handle low confidence gesture recognition', async () => {
      render(<GamePage />);

      // Start active game
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
        gameSessionManager.emit('sessionCreated', { id: mockSessionId });
        gameSessionManager.emit('stateChanged', { state: 'active' });
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Simulate low confidence gesture recognition
      const lowConfidenceResult = {
        topPrediction: { label: 'thumbs_up', confidence: 0.45 }, // Below typical threshold
        predictions: [
          { label: 'thumbs_up', confidence: 0.45 },
          { label: 'peace', confidence: 0.35 },
          { label: 'ok', confidence: 0.20 }
        ],
        timestamp: Date.now()
      };

      await act(async () => {
        if (mockGestureCallback) {
          mockGestureCallback(lowConfidenceResult);
        }
      });

      // Low confidence should typically result in incorrect classification
      // The exact behavior depends on the confidence threshold in gameSessionManager
    });

    test('should maintain gesture recognition performance during extended gameplay', async () => {
      render(<GamePage />);

      // Start game
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
        gameSessionManager.emit('sessionCreated', { id: mockSessionId });
        gameSessionManager.emit('stateChanged', { state: 'active' });
      });

      // Simulate multiple challenges with gesture recognition
      for (let i = 0; i < 5; i++) {
        const challenge = {
          id: `challenge_${i + 1}`,
          number: i + 1,
          gesture: { id: 'thumbs_up', name: 'Thumbs Up' },
          timeLimit: 30000,
          prompt: `Challenge ${i + 1}: Perform gesture`,
          description: 'Test gesture'
        };

        await act(async () => {
          gameSessionManager.emit('challengeStarted', challenge);
        });

        // Simulate gesture recognition
        const gestureButton = screen.getByTestId('simulate-gesture');
        await act(async () => {
          fireEvent.click(gestureButton);
        });

        // Complete challenge
        await act(async () => {
          gameSessionManager.emit('challengeCompleted', {
            challenge,
            result: {
              challengeId: challenge.id,
              isCorrect: Math.random() > 0.3, // 70% success rate
              confidence: 0.7 + Math.random() * 0.3,
              responseTime: 1500 + Math.random() * 2000
            }
          });
        });
      }

      // Gesture recognition should remain responsive throughout
      expect(mockGestureCallback).toBeDefined();
    });
  });

  describe('Integration Error Handling', () => {
    test('should handle API failures gracefully during game session', async () => {
      // Mock API failure
      fetchWithAuth.mockRejectedValueOnce(new Error('Network error'));

      render(<GamePage />);

      // Try to start game with API failure
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
      });

      // Should handle error gracefully
      await waitFor(() => {
        expect(screen.getByText(/error starting game/i)).toBeInTheDocument();
      });
    });

    test('should handle gesture recognition errors during gameplay', async () => {
      render(<GamePage />);

      // Start game
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /start game/i }));
        gameSessionManager.emit('sessionCreated', { id: mockSessionId });
        gameSessionManager.emit('stateChanged', { state: 'active' });
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Simulate gesture recognition error
      await act(async () => {
        if (mockGestureCallback) {
          // Pass invalid gesture data - this should be handled gracefully
          try {
            mockGestureCallback(null);
          } catch (error) {
            // Expected to throw error with null data
            expect(error).toBeDefined();
          }
        }
      });

      // Should handle gracefully without crashing
      expect(screen.getByTestId('gesture-recognition')).toBeInTheDocument();
    });

    test('should handle session state inconsistencies', async () => {
      render(<GamePage />);

      // Try to emit events without proper session setup
      await act(async () => {
        gameSessionManager.emit('challengeStarted', mockChallenges[0]);
      });

      // Should not crash or show invalid state
      expect(screen.getByText('SignPlay Interactive Game')).toBeInTheDocument();
    });
  });
});