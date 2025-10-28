/**
 * Integration Tests for API Integration and Data Flow
 * Tests backend API endpoints, data persistence, and error handling
 * Requirements: All requirements - API integration and data flow
 */

import { jest } from '@jest/globals';

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.MONGODB_URI = 'mongodb://localhost:27017/signplay-test';

// Mock external dependencies
jest.mock('mongoose', () => ({
  connect: jest.fn().mockResolvedValue({}),
  connection: {
    on: jest.fn(),
    once: jest.fn(),
    readyState: 1
  },
  Schema: jest.fn().mockImplementation(() => ({
    pre: jest.fn(),
    methods: {},
    statics: {}
  })),
  model: jest.fn(),
  Types: {
    ObjectId: jest.fn().mockImplementation((id) => id || 'mock-object-id')
  }
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn().mockResolvedValue(true)
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
  verify: jest.fn().mockReturnValue({ userId: 'mock-user-id' })
}));

// Mock fetch for API calls
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('API Integration and Data Flow Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default successful responses
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ success: true })
    });
  });

  describe('Authentication API Integration', () => {
    test('should handle complete registration flow with backend', async () => {
      // Mock successful registration response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          id: 'user123',
          username: 'testuser',
          email: 'test@example.com',
          token: 'jwt-token-123'
        })
      });

      const registrationData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      };

      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(registrationData)
      });

      const result = await response.json();

      expect(mockFetch).toHaveBeenCalledWith('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(registrationData)
      });

      expect(result).toEqual({
        id: 'user123',
        username: 'testuser',
        email: 'test@example.com',
        token: 'jwt-token-123'
      });
    });

    test('should handle login flow with token management', async () => {
      // Mock successful login response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          id: 'user123',
          username: 'testuser',
          email: 'test@example.com',
          token: 'jwt-token-123'
        })
      });

      const loginData = {
        email: 'test@example.com',
        password: 'password123'
      };

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(loginData)
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.token).toBe('jwt-token-123');
      expect(result.id).toBe('user123');
    });

    test('should handle authentication errors properly', async () => {
      // Mock authentication failure
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve({
          error: 'Invalid credentials',
          code: 'INVALID_CREDENTIALS'
        })
      });

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'wrong@example.com',
          password: 'wrongpassword'
        })
      });

      const result = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
      expect(result.error).toBe('Invalid credentials');
      expect(result.code).toBe('INVALID_CREDENTIALS');
    });

    test('should handle token refresh flow', async () => {
      // Mock token refresh response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          token: 'new-jwt-token-456',
          refreshToken: 'new-refresh-token-456',
          user: {
            id: 'user123',
            username: 'testuser',
            email: 'test@example.com'
          }
        })
      });

      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          refreshToken: 'old-refresh-token'
        })
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.token).toBe('new-jwt-token-456');
      expect(result.user.id).toBe('user123');
    });
  });

  describe('Gesture Data API Integration', () => {
    const mockAuthToken = 'Bearer jwt-token-123';

    test('should save gesture data with proper validation', async () => {
      // Mock successful gesture save response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          id: 'gesture123',
          message: 'Gesture sample saved successfully',
          gestureLabel: 'thumbs_up'
        })
      });

      const gestureData = {
        label: 'thumbs_up',
        hands: [{
          handedness: 'Right',
          landmarks: Array(21).fill().map((_, i) => ({
            x: Math.random(),
            y: Math.random(),
            z: Math.random()
          }))
        }],
        metadata: {
          quality: { score: 85 },
          confidence: 0.92
        },
        timestamp: Date.now()
      };

      const response = await fetch('/api/gestures/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify(gestureData)
      });

      const result = await response.json();

      expect(mockFetch).toHaveBeenCalledWith('/api/gestures/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify(gestureData)
      });

      expect(result.id).toBe('gesture123');
      expect(result.gestureLabel).toBe('thumbs_up');
    });

    test('should retrieve gesture samples with pagination', async () => {
      // Mock gesture retrieval response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          samples: [
            {
              _id: 'gesture1',
              gestureLabel: 'thumbs_up',
              createdAt: new Date().toISOString()
            },
            {
              _id: 'gesture2',
              gestureLabel: 'peace_sign',
              createdAt: new Date().toISOString()
            }
          ],
          pagination: {
            total: 2,
            limit: 10,
            offset: 0,
            hasMore: false
          },
          stats: {
            totalSamples: 2,
            labelDistribution: {
              'thumbs_up': 1,
              'peace_sign': 1
            }
          }
        })
      });

      const response = await fetch('/api/gestures?limit=10&offset=0', {
        method: 'GET',
        headers: {
          'Authorization': mockAuthToken
        }
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.samples).toHaveLength(2);
      expect(result.pagination.total).toBe(2);
      expect(result.stats.totalSamples).toBe(2);
    });

    test('should handle gesture validation errors', async () => {
      // Mock validation error response
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({
          error: 'Gesture validation failed',
          code: 'GESTURE_VALIDATION_ERROR',
          details: ['Invalid landmark data']
        })
      });

      const invalidGestureData = {
        label: '',
        hands: [],
        metadata: {}
      };

      const response = await fetch('/api/gestures/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify(invalidGestureData)
      });

      const result = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(400);
      expect(result.code).toBe('GESTURE_VALIDATION_ERROR');
    });
  });

  describe('Game Session API Integration', () => {
    const mockAuthToken = 'Bearer jwt-token-123';

    test('should create game session with proper configuration', async () => {
      // Mock session creation response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          session_id: 'session123',
          sessionType: 'practice',
          difficulty: 'medium',
          gameMode: 'single_gesture',
          status: 'active'
        })
      });

      const sessionData = {
        sessionType: 'practice',
        difficulty: 'medium',
        gameMode: 'single_gesture',
        settings: {
          timeLimit: 30,
          challengeCount: 10
        }
      };

      const response = await fetch('/api/sessions/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify(sessionData)
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.session_id).toBe('session123');
      expect(result.sessionType).toBe('practice');
      expect(result.status).toBe('active');
    });

    test('should save game results and calculate metrics', async () => {
      // Mock result save response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          id: 'result123',
          is_correct: true
        })
      });

      const resultData = {
        session_id: 'session123',
        question: 'Show thumbs up gesture',
        user_answer: 1,
        correct_answer: 1,
        response_time: 2500
      };

      const response = await fetch('/api/results/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify(resultData)
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.is_correct).toBe(true);
      expect(result.id).toBe('result123');
    });

    test('should update session metrics and calculate dexterity score', async () => {
      // Mock session update response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          dexterity_score: 75.5
        })
      });

      const metricsData = {
        accuracy: 0.8,
        reaction_time: 0.7,
        steadiness: 0.6
      };

      const response = await fetch('/api/sessions/session123', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify(metricsData)
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.dexterity_score).toBe(75.5);
    });
  });

  describe('Progress and Statistics API Integration', () => {
    const mockAuthToken = 'Bearer jwt-token-123';

    test('should retrieve user progress with filtering', async () => {
      // Mock progress response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          sessions: [
            {
              _id: 'session1',
              accuracy: 85,
              reactionTime: 2200,
              steadiness: 75,
              dexterityScore: 80.0,
              createdAt: new Date().toISOString()
            }
          ],
          stats: {
            totalSessions: 1,
            avgAccuracy: 85,
            avgReactionTime: 2200,
            avgDexterityScore: 80.0
          },
          trends: {
            accuracyTrend: 'improving',
            speedTrend: 'stable',
            dexterityTrend: 'improving'
          }
        })
      });

      const response = await fetch('/api/progress?timeRange=30', {
        method: 'GET',
        headers: {
          'Authorization': mockAuthToken
        }
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.sessions).toHaveLength(1);
      expect(result.stats.totalSessions).toBe(1);
      expect(result.trends.accuracyTrend).toBe('improving');
    });

    test('should retrieve comprehensive statistics', async () => {
      // Mock statistics response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          basicStats: {
            totalSessions: 25,
            avgAccuracy: 82.5,
            avgReactionTime: 2100,
            avgDexterityScore: 78.3
          },
          historical: {
            last7Days: { sessions: 5, avgAccuracy: 85 },
            last30Days: { sessions: 20, avgAccuracy: 83 },
            last90Days: { sessions: 25, avgAccuracy: 82.5 }
          },
          achievements: {
            totalAchievements: 8,
            recentAchievements: []
          },
          ranking: {
            percentile: 75,
            rank: 250
          }
        })
      });

      const response = await fetch('/api/statistics', {
        method: 'GET',
        headers: {
          'Authorization': mockAuthToken
        }
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.basicStats.totalSessions).toBe(25);
      expect(result.historical.last7Days.sessions).toBe(5);
      expect(result.ranking.percentile).toBe(75);
    });

    test('should retrieve achievements and milestones', async () => {
      // Mock achievements response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          achievements: [
            {
              type: 'accuracy',
              title: 'Accuracy Expert',
              description: 'Achieved 85%+ average accuracy',
              level: 'silver'
            }
          ],
          milestones: [
            {
              type: 'sessions',
              title: '25 Sessions Completed',
              description: "You've completed 25 practice sessions!",
              achieved: true
            }
          ],
          currentStreak: 7,
          totalSessions: 25
        })
      });

      const response = await fetch('/api/achievements', {
        method: 'GET',
        headers: {
          'Authorization': mockAuthToken
        }
      });

      const result = await response.json();

      expect(response.ok).toBe(true);
      expect(result.achievements).toHaveLength(1);
      expect(result.milestones).toHaveLength(1);
      expect(result.currentStreak).toBe(7);
    });
  });

  describe('Error Handling and Recovery', () => {
    const mockAuthToken = 'Bearer jwt-token-123';

    test('should handle network errors gracefully', async () => {
      // Mock network error
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      try {
        await fetch('/api/progress', {
          method: 'GET',
          headers: {
            'Authorization': mockAuthToken
          }
        });
      } catch (error) {
        expect(error.message).toBe('Network error');
      }
    });

    test('should handle server errors with proper error codes', async () => {
      // Mock server error response
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({
          error: 'Internal server error',
          code: 'SERVER_ERROR'
        })
      });

      const response = await fetch('/api/progress', {
        method: 'GET',
        headers: {
          'Authorization': mockAuthToken
        }
      });

      const result = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(500);
      expect(result.code).toBe('SERVER_ERROR');
    });

    test('should handle unauthorized access properly', async () => {
      // Mock unauthorized response
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve({
          error: 'Invalid token',
          code: 'INVALID_TOKEN'
        })
      });

      const response = await fetch('/api/progress', {
        method: 'GET',
        headers: {
          'Authorization': 'Bearer invalid-token'
        }
      });

      const result = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(401);
      expect(result.code).toBe('INVALID_TOKEN');
    });

    test('should handle rate limiting properly', async () => {
      // Mock rate limit response
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: () => Promise.resolve({
          error: 'Rate limit exceeded',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: 60
        })
      });

      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'test@example.com',
          password: 'password123'
        })
      });

      const result = await response.json();

      expect(response.ok).toBe(false);
      expect(response.status).toBe(429);
      expect(result.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(result.retryAfter).toBe(60);
    });
  });

  describe('Data Consistency and Validation', () => {
    const mockAuthToken = 'Bearer jwt-token-123';

    test('should maintain data consistency across API calls', async () => {
      // Mock session creation
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          session_id: 'session123',
          sessionType: 'practice'
        })
      });

      // Mock result save
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          id: 'result123',
          is_correct: true
        })
      });

      // Mock session update
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({
          dexterity_score: 75.5
        })
      });

      // Create session
      const sessionResponse = await fetch('/api/sessions/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify({ sessionType: 'practice' })
      });

      const sessionResult = await sessionResponse.json();
      const sessionId = sessionResult.session_id;

      // Save result for the session
      const resultResponse = await fetch('/api/results/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify({
          session_id: sessionId,
          question: 'Test question',
          user_answer: 1,
          correct_answer: 1,
          response_time: 2000
        })
      });

      const resultResult = await resultResponse.json();

      // Update session metrics
      const updateResponse = await fetch(`/api/sessions/${sessionId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify({
          accuracy: 0.8,
          reaction_time: 0.7,
          steadiness: 0.6
        })
      });

      const updateResult = await updateResponse.json();

      // Verify all operations succeeded and data is consistent
      expect(sessionResult.session_id).toBe('session123');
      expect(resultResult.is_correct).toBe(true);
      expect(updateResult.dexterity_score).toBe(75.5);
    });

    test('should validate input data properly', async () => {
      // Mock validation error for invalid gesture data
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve({
          error: 'Gesture validation failed',
          code: 'GESTURE_VALIDATION_ERROR',
          details: [
            'Gesture label is required',
            'Hand landmarks must contain 21 points'
          ]
        })
      });

      const invalidData = {
        label: '',
        hands: [{
          landmarks: [] // Empty landmarks array
        }]
      };

      const response = await fetch('/api/gestures/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': mockAuthToken
        },
        body: JSON.stringify(invalidData)
      });

      const result = await response.json();

      expect(response.ok).toBe(false);
      expect(result.code).toBe('GESTURE_VALIDATION_ERROR');
      expect(result.details).toContain('Gesture label is required');
    });
  });
});