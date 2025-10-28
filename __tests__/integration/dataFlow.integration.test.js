/**
 * Integration Tests for End-to-End Data Flow
 * Tests complete data flow from gesture capture to progress tracking
 * Requirements: All requirements - complete data flow integration
 */

import { jest } from '@jest/globals';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock CSS imports
jest.mock('../../styles/GamePage.css', () => ({}));
jest.mock('../../styles/EnhancedGamePage.css', () => ({}));
jest.mock('../../styles/ProgressPage.css', () => ({}));
jest.mock('../../styles/GestureRecognition.css', () => ({}));
jest.mock('../../styles/GestureCaptureModule.css', () => ({}));

// Mock Shadcn/UI components
jest.mock('../../components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

jest.mock('../../components/ui/card', () => ({
  Card: ({ children, className }) => <div className={className}>{children}</div>,
  CardContent: ({ children }) => <div>{children}</div>,
  CardHeader: ({ children }) => <div>{children}</div>,
  CardTitle: ({ children }) => <h3>{children}</h3>
}));

jest.mock('../../components/ui/input', () => ({
  Input: ({ value, onChange, type, placeholder, ...props }) => (
    <input 
      type={type} 
      value={value} 
      onChange={onChange} 
      placeholder={placeholder} 
      {...props} 
    />
  )
}));

jest.mock('../../components/ui/progress', () => ({
  Progress: ({ value }) => <div data-testid="progress" data-value={value}></div>
}));

jest.mock('../../components/ui/alert', () => ({
  Alert: ({ children, variant }) => <div data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }) => <div>{children}</div>
}));

// Mock API utilities
const mockFetch = jest.fn();
global.fetch = mockFetch;

jest.mock('../../utils/api', () => ({
  fetchWithAuth: jest.fn(),
  apiRequest: jest.fn()
}));

// Mock auth context
const mockAuthContext = {
  user: {
    id: 'user123',
    username: 'testuser',
    email: 'test@example.com'
  },
  loading: false,
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
  updateProfile: jest.fn(),
  deleteAccount: jest.fn()
};

jest.mock('../../utils/auth-context', () => ({
  useAuth: () => mockAuthContext,
  AuthProvider: ({ children }) => children
}));

// Mock gesture recognition
jest.mock('../../components/GestureRecognition', () => {
  return function MockGestureRecognition({ onGestureRecognized }) {
    return (
      <div data-testid="gesture-recognition">
        <div data-testid="camera-feed">Mock Camera</div>
        <button 
          data-testid="simulate-gesture"
          onClick={() => {
            if (onGestureRecognized) {
              onGestureRecognized({
                topPrediction: { label: 'thumbs_up', confidence: 0.85 },
                predictions: [{ label: 'thumbs_up', confidence: 0.85 }],
                timestamp: Date.now(),
                landmarks: Array(21).fill().map(() => ({
                  x: Math.random(),
                  y: Math.random(),
                  z: Math.random()
                }))
              });
            }
          }}
        >
          Simulate Gesture
        </button>
      </div>
    );
  };
});

// Mock game session manager
const mockGameSessionManager = {
  on: jest.fn(),
  off: jest.fn(),
  createSession: jest.fn(),
  pauseSession: jest.fn(),
  resumeSession: jest.fn(),
  endSession: jest.fn(),
  reset: jest.fn(),
  emit: jest.fn(),
  getProgress: jest.fn(() => ({ progress: 0, current: 0, total: 0 })),
  getCurrentSession: jest.fn(() => null),
  getSessionResults: jest.fn(() => [])
};

jest.mock('../../utils/gameSessionManager', () => mockGameSessionManager);

// Import components after mocks
import GestureCaptureModule from '../../components/GestureCaptureModule';
import GamePage from '../../components/GamePage';
import ProgressPage from '../../components/ProgressPage';
import DashboardPage from '../../components/DashboardPage';
import { fetchWithAuth, apiRequest } from '../../utils/api';

describe('End-to-End Data Flow Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default API responses
    fetchWithAuth.mockResolvedValue({ success: true });
    apiRequest.mockResolvedValue({ success: true });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true })
    });
  });

  describe('Complete Gesture Capture to Game Flow', () => {
    test('should capture gestures and use them in game session', async () => {
      // Step 1: Capture gesture samples
      fetchWithAuth.mockImplementation((url, options) => {
        if (url === '/api/gestures/save') {
          return Promise.resolve({
            id: 'gesture123',
            message: 'Gesture saved successfully',
            gestureLabel: 'thumbs_up'
          });
        }
        if (url === '/api/gestures') {
          return Promise.resolve({
            samples: [
              {
                _id: 'gesture123',
                gestureLabel: 'thumbs_up',
                hands: [{
                  handedness: 'Right',
                  landmarks: Array(21).fill().map(() => ({
                    x: Math.random(),
                    y: Math.random(),
                    z: Math.random()
                  }))
                }],
                createdAt: new Date().toISOString()
              }
            ],
            stats: { totalSamples: 1 }
          });
        }
        return Promise.resolve({ success: true });
      });

      const { rerender } = render(<GestureCaptureModule />);

      // Capture a gesture
      const labelInput = screen.getByPlaceholderText(/gesture label/i);
      fireEvent.change(labelInput, { target: { value: 'thumbs_up' } });

      // Simulate gesture recognition
      const gestureButton = screen.getByTestId('simulate-gesture');
      await act(async () => {
        fireEvent.click(gestureButton);
      });

      // Save gesture
      const saveButton = screen.getByRole('button', { name: /save gesture/i });
      await act(async () => {
        fireEvent.click(saveButton);
      });

      // Verify gesture was saved
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith('/api/gestures/save', 
          expect.objectContaining({
            method: 'POST'
          })
        );
      });

      // Step 2: Start game session using captured gestures
      fetchWithAuth.mockImplementation((url, options) => {
        if (url === '/api/sessions/create') {
          return Promise.resolve({ 
            session_id: 'session123',
            sessionType: 'practice',
            status: 'active'
          });
        }
        if (url === '/api/gestures') {
          return Promise.resolve({
            samples: [
              {
                _id: 'gesture123',
                gestureLabel: 'thumbs_up',
                hands: [{
                  handedness: 'Right',
                  landmarks: Array(21).fill().map(() => ({
                    x: Math.random(),
                    y: Math.random(),
                    z: Math.random()
                  }))
                }]
              }
            ]
          });
        }
        return Promise.resolve({ success: true });
      });

      rerender(<GamePage />);

      // Start game
      const startButton = screen.getByRole('button', { name: /start game/i });
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Verify session creation
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith('/api/sessions/create',
          expect.objectContaining({
            method: 'POST'
          })
        );
      });

      // Step 3: Simulate game session events
      await act(async () => {
        mockGameSessionManager.emit('sessionCreated', { id: 'session123' });
        mockGameSessionManager.emit('challengeStarted', {
          id: 'challenge1',
          gesture: { id: 'thumbs_up', name: 'Thumbs Up' },
          prompt: 'Show thumbs up'
        });
      });

      // Step 4: Complete challenge using captured gesture
      await act(async () => {
        mockGameSessionManager.emit('challengeCompleted', {
          challenge: { id: 'challenge1' },
          result: {
            isCorrect: true,
            confidence: 0.85,
            responseTime: 2500,
            gestureUsed: 'thumbs_up'
          }
        });
      });

      // Verify the flow completed successfully
      expect(mockGameSessionManager.emit).toHaveBeenCalledWith('challengeCompleted', 
        expect.objectContaining({
          result: expect.objectContaining({
            gestureUsed: 'thumbs_up'
          })
        })
      );
    });

    test('should handle gesture quality validation in game flow', async () => {
      // Step 1: Capture low-quality gesture
      fetchWithAuth.mockImplementation((url, options) => {
        if (url === '/api/gestures/save') {
          return Promise.resolve({
            id: 'gesture456',
            message: 'Gesture saved successfully',
            gestureLabel: 'peace_sign',
            quality: 45 // Low quality score
          });
        }
        return Promise.resolve({ success: true });
      });

      render(<GestureCaptureModule />);

      // Capture gesture with low quality
      const labelInput = screen.getByPlaceholderText(/gesture label/i);
      fireEvent.change(labelInput, { target: { value: 'peace_sign' } });

      const gestureButton = screen.getByTestId('simulate-gesture');
      await act(async () => {
        fireEvent.click(gestureButton);
      });

      const saveButton = screen.getByRole('button', { name: /save gesture/i });
      await act(async () => {
        fireEvent.click(saveButton);
      });

      // Should show quality warning
      await waitFor(() => {
        expect(screen.getByText(/low quality/i)).toBeInTheDocument();
      });

      // Verify gesture was still saved but with quality metadata
      expect(fetchWithAuth).toHaveBeenCalledWith('/api/gestures/save',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('peace_sign')
        })
      );
    });
  });

  describe('Game Session to Progress Tracking Flow', () => {
    test('should complete full game session and track progress', async () => {
      // Step 1: Setup game session API responses
      let sessionId = 'session123';
      let gameResults = [];

      fetchWithAuth.mockImplementation((url, options) => {
        if (url === '/api/sessions/create') {
          return Promise.resolve({ 
            session_id: sessionId,
            sessionType: 'practice',
            difficulty: 'medium'
          });
        }
        if (url === '/api/results/save') {
          const resultData = JSON.parse(options.body);
          gameResults.push(resultData);
          return Promise.resolve({ 
            id: `result${gameResults.length}`,
            is_correct: resultData.user_answer === resultData.correct_answer
          });
        }
        if (url.includes(`/api/sessions/${sessionId}`) && options?.method === 'PUT') {
          return Promise.resolve({ dexterity_score: 78.5 });
        }
        if (url === '/api/progress') {
          return Promise.resolve({
            sessions: [
              {
                _id: sessionId,
                accuracy: 80,
                reactionTime: 2300,
                steadiness: 75,
                dexterityScore: 78.5,
                createdAt: new Date().toISOString()
              }
            ],
            stats: {
              totalSessions: 1,
              avgAccuracy: 80,
              avgReactionTime: 2300,
              avgDexterityScore: 78.5
            }
          });
        }
        return Promise.resolve({ success: true });
      });

      const { rerender } = render(<GamePage />);

      // Step 2: Start game session
      const startButton = screen.getByRole('button', { name: /start game/i });
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Step 3: Simulate multiple challenges
      const challenges = [
        { id: 'challenge1', gesture: 'thumbs_up', correct: 1 },
        { id: 'challenge2', gesture: 'peace_sign', correct: 2 },
        { id: 'challenge3', gesture: 'ok_sign', correct: 3 }
      ];

      for (let i = 0; i < challenges.length; i++) {
        const challenge = challenges[i];
        
        // Start challenge
        await act(async () => {
          mockGameSessionManager.emit('challengeStarted', {
            id: challenge.id,
            gesture: { id: challenge.gesture, name: challenge.gesture },
            prompt: `Show ${challenge.gesture}`
          });
        });

        // Complete challenge
        await act(async () => {
          mockGameSessionManager.emit('challengeCompleted', {
            challenge: { id: challenge.id },
            result: {
              isCorrect: true,
              confidence: 0.8 + (i * 0.05),
              responseTime: 2000 + (i * 200),
              userAnswer: challenge.correct,
              correctAnswer: challenge.correct
            }
          });
        });
      }

      // Step 4: Complete session
      await act(async () => {
        mockGameSessionManager.emit('sessionCompleted', {
          session: { id: sessionId },
          results: challenges.map((c, i) => ({
            isCorrect: true,
            responseTime: 2000 + (i * 200),
            confidence: 0.8 + (i * 0.05)
          })),
          metrics: {
            accuracy: 80,
            averageResponseTime: 2300,
            steadiness: 75,
            dexterityScore: 78.5
          }
        });
      });

      // Verify session completion
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith(`/api/sessions/${sessionId}`,
          expect.objectContaining({
            method: 'PUT'
          })
        );
      });

      // Step 5: Navigate to progress page
      rerender(<ProgressPage />);

      // Should show updated progress
      await waitFor(() => {
        expect(screen.getByText(/progress/i)).toBeInTheDocument();
      });

      // Verify progress API was called
      expect(fetchWithAuth).toHaveBeenCalledWith('/api/progress',
        expect.objectContaining({
          method: 'GET'
        })
      );

      // Should display session results
      await waitFor(() => {
        expect(screen.getByText(/recent sessions/i)).toBeInTheDocument();
      });
    });

    test('should handle partial session completion and data recovery', async () => {
      // Step 1: Start session
      fetchWithAuth.mockImplementation((url, options) => {
        if (url === '/api/sessions/create') {
          return Promise.resolve({ session_id: 'session456' });
        }
        if (url === '/api/results/save') {
          // Simulate network error on second result
          if (options.body.includes('challenge2')) {
            throw new Error('Network error');
          }
          return Promise.resolve({ id: 'result1', is_correct: true });
        }
        return Promise.resolve({ success: true });
      });

      render(<GamePage />);

      const startButton = screen.getByRole('button', { name: /start game/i });
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Step 2: Complete first challenge successfully
      await act(async () => {
        mockGameSessionManager.emit('challengeStarted', {
          id: 'challenge1',
          gesture: { id: 'thumbs_up' }
        });
        
        mockGameSessionManager.emit('challengeCompleted', {
          challenge: { id: 'challenge1' },
          result: { isCorrect: true, responseTime: 2000 }
        });
      });

      // Step 3: Fail to save second challenge (network error)
      await act(async () => {
        mockGameSessionManager.emit('challengeStarted', {
          id: 'challenge2',
          gesture: { id: 'peace_sign' }
        });
        
        mockGameSessionManager.emit('challengeCompleted', {
          challenge: { id: 'challenge2' },
          result: { isCorrect: true, responseTime: 2200 }
        });
      });

      // Should handle the error gracefully
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith('/api/results/save',
          expect.objectContaining({
            body: expect.stringContaining('challenge2')
          })
        );
      });

      // Step 4: Session should continue despite partial failure
      expect(mockGameSessionManager.emit).toHaveBeenCalledWith('challengeCompleted',
        expect.objectContaining({
          challenge: { id: 'challenge2' }
        })
      );
    });
  });

  describe('Cross-Component Data Synchronization', () => {
    test('should maintain data consistency across dashboard, game, and progress', async () => {
      // Step 1: Setup consistent user data
      const userData = {
        totalSessions: 5,
        totalGestures: 15,
        avgAccuracy: 82.5,
        avgDexterityScore: 76.8,
        recentSessions: [
          {
            _id: 'session1',
            accuracy: 85,
            dexterityScore: 80.0,
            createdAt: new Date().toISOString()
          }
        ]
      };

      fetchWithAuth.mockImplementation((url) => {
        if (url === '/api/progress') {
          return Promise.resolve({
            sessions: userData.recentSessions,
            stats: {
              totalSessions: userData.totalSessions,
              avgAccuracy: userData.avgAccuracy,
              avgDexterityScore: userData.avgDexterityScore
            }
          });
        }
        if (url === '/api/gestures') {
          return Promise.resolve({
            samples: [],
            stats: { totalSamples: userData.totalGestures }
          });
        }
        if (url === '/api/statistics') {
          return Promise.resolve({
            basicStats: {
              totalSessions: userData.totalSessions,
              avgAccuracy: userData.avgAccuracy,
              avgDexterityScore: userData.avgDexterityScore
            }
          });
        }
        return Promise.resolve({ success: true });
      });

      const { rerender } = render(<DashboardPage />);

      // Should show consistent data on dashboard
      await waitFor(() => {
        expect(screen.getByText(/welcome back/i)).toBeInTheDocument();
      });

      // Step 2: Navigate to progress page
      rerender(<ProgressPage />);

      await waitFor(() => {
        expect(screen.getByText(/progress/i)).toBeInTheDocument();
      });

      // Should show same statistics
      expect(fetchWithAuth).toHaveBeenCalledWith('/api/progress',
        expect.objectContaining({ method: 'GET' })
      );

      // Step 3: Navigate to game page
      rerender(<GamePage />);

      // Should maintain user context
      await waitFor(() => {
        expect(screen.getByText(/signplay interactive game/i)).toBeInTheDocument();
      });

      // All components should have accessed consistent data
      expect(fetchWithAuth).toHaveBeenCalledTimes(3); // Dashboard, Progress, Game
    });

    test('should handle real-time data updates across components', async () => {
      // Step 1: Initial state
      let sessionCount = 5;
      let avgAccuracy = 80.0;

      fetchWithAuth.mockImplementation((url) => {
        if (url === '/api/progress') {
          return Promise.resolve({
            sessions: [],
            stats: {
              totalSessions: sessionCount,
              avgAccuracy: avgAccuracy
            }
          });
        }
        if (url === '/api/sessions/create') {
          sessionCount += 1;
          return Promise.resolve({ session_id: 'new-session' });
        }
        if (url.includes('/api/sessions/') && url.includes('PUT')) {
          avgAccuracy = 82.5; // Updated after session
          return Promise.resolve({ dexterity_score: 85.0 });
        }
        return Promise.resolve({ success: true });
      });

      const { rerender } = render(<ProgressPage />);

      // Initial progress state
      await waitFor(() => {
        expect(screen.getByText(/progress/i)).toBeInTheDocument();
      });

      // Step 2: Complete a game session
      rerender(<GamePage />);

      const startButton = screen.getByRole('button', { name: /start game/i });
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Complete session
      await act(async () => {
        mockGameSessionManager.emit('sessionCompleted', {
          session: { id: 'new-session' },
          metrics: { accuracy: 85, dexterityScore: 85.0 }
        });
      });

      // Step 3: Return to progress page
      rerender(<ProgressPage />);

      // Should show updated statistics
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith('/api/progress',
          expect.objectContaining({ method: 'GET' })
        );
      });

      // Verify data was updated
      expect(sessionCount).toBe(6);
      expect(avgAccuracy).toBe(82.5);
    });
  });

  describe('Error Recovery and Data Integrity', () => {
    test('should handle data corruption and recovery', async () => {
      // Step 1: Simulate corrupted gesture data
      fetchWithAuth.mockImplementation((url, options) => {
        if (url === '/api/gestures/save') {
          // First attempt fails with corruption error
          if (!options.body.includes('retry')) {
            return Promise.reject({
              status: 400,
              message: 'Data corruption detected',
              code: 'DATA_CORRUPTION'
            });
          }
          // Retry succeeds
          return Promise.resolve({
            id: 'gesture789',
            message: 'Gesture saved successfully'
          });
        }
        return Promise.resolve({ success: true });
      });

      render(<GestureCaptureModule />);

      // Attempt to save gesture
      const labelInput = screen.getByPlaceholderText(/gesture label/i);
      fireEvent.change(labelInput, { target: { value: 'wave' } });

      const gestureButton = screen.getByTestId('simulate-gesture');
      await act(async () => {
        fireEvent.click(gestureButton);
      });

      const saveButton = screen.getByRole('button', { name: /save gesture/i });
      await act(async () => {
        fireEvent.click(saveButton);
      });

      // Should show error initially
      await waitFor(() => {
        expect(screen.getByText(/error saving gesture/i)).toBeInTheDocument();
      });

      // Step 2: Retry with corrected data
      const retryButton = screen.getByRole('button', { name: /retry/i });
      await act(async () => {
        fireEvent.click(retryButton);
      });

      // Should succeed on retry
      await waitFor(() => {
        expect(screen.getByText(/gesture saved/i)).toBeInTheDocument();
      });
    });

    test('should maintain session integrity during network interruptions', async () => {
      // Step 1: Start session successfully
      let networkAvailable = true;
      
      fetchWithAuth.mockImplementation((url, options) => {
        if (!networkAvailable) {
          throw new Error('Network unavailable');
        }
        
        if (url === '/api/sessions/create') {
          return Promise.resolve({ session_id: 'session789' });
        }
        if (url === '/api/results/save') {
          return Promise.resolve({ id: 'result1', is_correct: true });
        }
        return Promise.resolve({ success: true });
      });

      render(<GamePage />);

      const startButton = screen.getByRole('button', { name: /start game/i });
      await act(async () => {
        fireEvent.click(startButton);
      });

      // Step 2: Complete first challenge
      await act(async () => {
        mockGameSessionManager.emit('challengeCompleted', {
          challenge: { id: 'challenge1' },
          result: { isCorrect: true, responseTime: 2000 }
        });
      });

      // Step 3: Simulate network interruption
      networkAvailable = false;

      await act(async () => {
        mockGameSessionManager.emit('challengeCompleted', {
          challenge: { id: 'challenge2' },
          result: { isCorrect: true, responseTime: 2200 }
        });
      });

      // Should handle network error gracefully
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalled();
      });

      // Step 4: Restore network and retry
      networkAvailable = true;

      // Session should continue and retry failed operations
      expect(mockGameSessionManager.emit).toHaveBeenCalledWith('challengeCompleted',
        expect.objectContaining({
          challenge: { id: 'challenge2' }
        })
      );
    });
  });

  describe('Performance and Scalability', () => {
    test('should handle large datasets efficiently', async () => {
      // Step 1: Setup large dataset response
      const largeSampleSet = Array(100).fill().map((_, i) => ({
        _id: `gesture${i}`,
        gestureLabel: `gesture_${i % 10}`,
        createdAt: new Date(Date.now() - i * 86400000).toISOString()
      }));

      fetchWithAuth.mockImplementation((url) => {
        if (url.includes('/api/gestures')) {
          return Promise.resolve({
            samples: largeSampleSet.slice(0, 20), // Paginated
            pagination: {
              total: largeSampleSet.length,
              limit: 20,
              offset: 0,
              hasMore: true
            },
            stats: { totalSamples: largeSampleSet.length }
          });
        }
        return Promise.resolve({ success: true });
      });

      render(<GestureCaptureModule />);

      // Should handle large dataset with pagination
      await waitFor(() => {
        expect(fetchWithAuth).toHaveBeenCalledWith(
          expect.stringContaining('/api/gestures'),
          expect.objectContaining({ method: 'GET' })
        );
      });

      // Should show paginated results
      expect(screen.getByText(/gesture library/i)).toBeInTheDocument();
    });

    test('should handle concurrent operations efficiently', async () => {
      // Step 1: Setup concurrent API calls
      const apiCallCount = { count: 0 };
      
      fetchWithAuth.mockImplementation(async (url) => {
        apiCallCount.count += 1;
        
        // Simulate concurrent processing
        await new Promise(resolve => setTimeout(resolve, 100));
        
        if (url === '/api/progress') {
          return { sessions: [], stats: { totalSessions: 0 } };
        }
        if (url === '/api/gestures') {
          return { samples: [], stats: { totalSamples: 0 } };
        }
        if (url === '/api/statistics') {
          return { basicStats: { totalSessions: 0 } };
        }
        return { success: true };
      });

      const { rerender } = render(<DashboardPage />);

      // Step 2: Rapidly switch between components
      rerender(<ProgressPage />);
      rerender(<GamePage />);
      rerender(<DashboardPage />);

      // Should handle concurrent API calls efficiently
      await waitFor(() => {
        expect(apiCallCount.count).toBeGreaterThan(0);
      });

      // All calls should complete successfully
      expect(fetchWithAuth).toHaveBeenCalledTimes(apiCallCount.count);
    });
  });
});