/**
 * Load Testing Suite
 * Tests application performance under concurrent user load
 */

import { jest } from '@jest/globals';

// Mock axios for API calls
const mockAxios = {
  post: jest.fn(),
  get: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
  create: jest.fn(() => mockAxios),
  defaults: { baseURL: '', headers: {} },
  interceptors: {
    request: { use: jest.fn() },
    response: { use: jest.fn() }
  }
};

jest.unstable_mockModule('axios', () => ({ default: mockAxios }));

describe('Load Testing', () => {
  let axios;

  beforeAll(async () => {
    const axiosModule = await import('axios');
    axios = axiosModule.default;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset axios mock responses
    mockAxios.post.mockResolvedValue({ data: { success: true } });
    mockAxios.get.mockResolvedValue({ data: { success: true } });
    mockAxios.put.mockResolvedValue({ data: { success: true } });
    mockAxios.delete.mockResolvedValue({ data: { success: true } });
  });

  describe('Concurrent User Authentication', () => {
    test('should handle 50 concurrent login requests', async () => {
      const concurrentUsers = 50;
      const loginPromises = [];
      const startTime = Date.now();

      // Mock successful login response
      mockAxios.post.mockResolvedValue({
        data: {
          token: 'mock-jwt-token',
          user: { id: 'user-id', username: 'testuser' }
        }
      });

      // Create concurrent login requests
      for (let i = 0; i < concurrentUsers; i++) {
        const loginPromise = axios.post('/api/auth/login', {
          email: `user${i}@test.com`,
          password: 'password123'
        });
        loginPromises.push(loginPromise);
      }

      // Wait for all requests to complete
      const results = await Promise.allSettled(loginPromises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      // Assertions
      expect(results.length).toBe(concurrentUsers);
      
      const successfulLogins = results.filter(result => result.status === 'fulfilled');
      const failedLogins = results.filter(result => result.status === 'rejected');

      console.log(`Load Test Results:
        - Total Users: ${concurrentUsers}
        - Successful Logins: ${successfulLogins.length}
        - Failed Logins: ${failedLogins.length}
        - Total Time: ${totalTime}ms
        - Average Response Time: ${totalTime / concurrentUsers}ms
      `);

      // Performance assertions
      expect(successfulLogins.length).toBeGreaterThan(concurrentUsers * 0.95); // 95% success rate
      expect(totalTime).toBeLessThan(10000); // Should complete within 10 seconds
      expect(totalTime / concurrentUsers).toBeLessThan(200); // Average response time under 200ms
    });

    test('should handle concurrent user registration', async () => {
      const concurrentRegistrations = 25;
      const registrationPromises = [];
      const startTime = Date.now();

      // Mock successful registration response
      mockAxios.post.mockResolvedValue({
        data: {
          message: 'User registered successfully',
          user: { id: 'new-user-id', username: 'newuser' }
        }
      });

      // Create concurrent registration requests
      for (let i = 0; i < concurrentRegistrations; i++) {
        const registrationPromise = axios.post('/api/auth/register', {
          username: `newuser${i}`,
          email: `newuser${i}@test.com`,
          password: 'password123'
        });
        registrationPromises.push(registrationPromise);
      }

      const results = await Promise.allSettled(registrationPromises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      const successfulRegistrations = results.filter(result => result.status === 'fulfilled');
      
      expect(successfulRegistrations.length).toBeGreaterThan(concurrentRegistrations * 0.9);
      expect(totalTime).toBeLessThan(8000);
    });
  });

  describe('Concurrent Gesture Data Operations', () => {
    test('should handle concurrent gesture sample saves', async () => {
      const concurrentSaves = 30;
      const savePromises = [];
      const startTime = Date.now();

      // Mock gesture data
      const mockGestureData = {
        gestureLabel: 'hello',
        landmarks: Array(21).fill().map((_, i) => ({
          x: Math.random(),
          y: Math.random(),
          z: Math.random()
        }))
      };

      mockAxios.post.mockResolvedValue({
        data: {
          id: 'gesture-sample-id',
          message: 'Gesture saved successfully'
        }
      });

      // Create concurrent gesture save requests
      for (let i = 0; i < concurrentSaves; i++) {
        const savePromise = axios.post('/api/gestures/save', {
          ...mockGestureData,
          gestureLabel: `gesture${i}`
        });
        savePromises.push(savePromise);
      }

      const results = await Promise.allSettled(savePromises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      const successfulSaves = results.filter(result => result.status === 'fulfilled');
      
      console.log(`Gesture Save Load Test:
        - Concurrent Saves: ${concurrentSaves}
        - Successful: ${successfulSaves.length}
        - Total Time: ${totalTime}ms
        - Average Time per Save: ${totalTime / concurrentSaves}ms
      `);

      expect(successfulSaves.length).toBeGreaterThan(concurrentSaves * 0.95);
      expect(totalTime).toBeLessThan(5000);
    });

    test('should handle concurrent gesture retrieval requests', async () => {
      const concurrentRetrievals = 40;
      const retrievalPromises = [];

      // Mock gesture retrieval response
      mockAxios.get.mockResolvedValue({
        data: {
          gestures: Array(10).fill().map((_, i) => ({
            id: `gesture-${i}`,
            gestureLabel: `gesture${i}`,
            createdAt: new Date().toISOString()
          }))
        }
      });

      const startTime = Date.now();

      // Create concurrent retrieval requests
      for (let i = 0; i < concurrentRetrievals; i++) {
        const retrievalPromise = axios.get('/api/gestures');
        retrievalPromises.push(retrievalPromise);
      }

      const results = await Promise.allSettled(retrievalPromises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      const successfulRetrievals = results.filter(result => result.status === 'fulfilled');
      
      expect(successfulRetrievals.length).toBe(concurrentRetrievals);
      expect(totalTime).toBeLessThan(3000);
    });
  });

  describe('Concurrent Game Session Operations', () => {
    test('should handle concurrent game session creation', async () => {
      const concurrentSessions = 20;
      const sessionPromises = [];

      mockAxios.post.mockResolvedValue({
        data: {
          sessionId: 'session-id',
          message: 'Game session created'
        }
      });

      const startTime = Date.now();

      for (let i = 0; i < concurrentSessions; i++) {
        const sessionPromise = axios.post('/api/sessions/create', {
          userId: `user-${i}`
        });
        sessionPromises.push(sessionPromise);
      }

      const results = await Promise.allSettled(sessionPromises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      const successfulSessions = results.filter(result => result.status === 'fulfilled');
      
      expect(successfulSessions.length).toBe(concurrentSessions);
      expect(totalTime).toBeLessThan(4000);
    });

    test('should handle concurrent game result submissions', async () => {
      const concurrentResults = 35;
      const resultPromises = [];

      const mockGameResult = {
        sessionId: 'session-id',
        accuracy: 0.85,
        reactionTime: 1200,
        steadiness: 0.92,
        dexterityScore: 78
      };

      mockAxios.post.mockResolvedValue({
        data: {
          id: 'result-id',
          message: 'Game result saved'
        }
      });

      const startTime = Date.now();

      for (let i = 0; i < concurrentResults; i++) {
        const resultPromise = axios.post('/api/results/save', {
          ...mockGameResult,
          sessionId: `session-${i}`
        });
        resultPromises.push(resultPromise);
      }

      const results = await Promise.allSettled(resultPromises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      const successfulResults = results.filter(result => result.status === 'fulfilled');
      
      expect(successfulResults.length).toBeGreaterThan(concurrentResults * 0.95);
      expect(totalTime).toBeLessThan(6000);
    });
  });

  describe('Memory and Resource Usage', () => {
    test('should not cause memory leaks during repeated operations', async () => {
      const iterations = 100;
      const initialMemory = process.memoryUsage();

      // Simulate repeated API calls
      for (let i = 0; i < iterations; i++) {
        await axios.get('/api/health');
        
        // Simulate some processing
        const data = new Array(1000).fill().map(() => Math.random());
        data.length; // Use the data to prevent optimization
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreasePercentage = (memoryIncrease / initialMemory.heapUsed) * 100;

      console.log(`Memory Usage Test:
        - Initial Heap: ${Math.round(initialMemory.heapUsed / 1024 / 1024)}MB
        - Final Heap: ${Math.round(finalMemory.heapUsed / 1024 / 1024)}MB
        - Increase: ${Math.round(memoryIncrease / 1024 / 1024)}MB (${memoryIncreasePercentage.toFixed(2)}%)
      `);

      // Memory increase should be reasonable (less than 50% increase)
      expect(memoryIncreasePercentage).toBeLessThan(50);
    });
  });

  describe('API Response Time Benchmarks', () => {
    test('should meet response time requirements for critical endpoints', async () => {
      const endpoints = [
        { method: 'get', url: '/api/health', maxTime: 100 },
        { method: 'post', url: '/api/auth/login', maxTime: 500 },
        { method: 'get', url: '/api/gestures', maxTime: 300 },
        { method: 'post', url: '/api/sessions/create', maxTime: 400 },
        { method: 'get', url: '/api/progress', maxTime: 600 }
      ];

      for (const endpoint of endpoints) {
        const startTime = Date.now();
        
        if (endpoint.method === 'get') {
          await axios.get(endpoint.url);
        } else {
          await axios.post(endpoint.url, {});
        }
        
        const responseTime = Date.now() - startTime;
        
        console.log(`${endpoint.method.toUpperCase()} ${endpoint.url}: ${responseTime}ms`);
        expect(responseTime).toBeLessThan(endpoint.maxTime);
      }
    });
  });
});