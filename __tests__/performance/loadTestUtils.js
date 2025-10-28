/**
 * Load Testing Utilities
 * Helper functions for simulating realistic load testing scenarios
 */

import { jest } from '@jest/globals';

export class LoadTestSimulator {
  constructor(options = {}) {
    this.baseURL = options.baseURL || 'http://localhost:5000';
    this.concurrentUsers = options.concurrentUsers || 50;
    this.testDuration = options.testDuration || 60000; // 1 minute
    this.rampUpTime = options.rampUpTime || 10000; // 10 seconds
    this.thinkTime = options.thinkTime || 1000; // 1 second between requests
    
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      maxResponseTime: 0,
      minResponseTime: Infinity,
      responseTimes: [],
      errors: []
    };
  }

  // Simulate realistic user journey
  async simulateUserJourney(userId) {
    const userActions = [
      () => this.simulateLogin(userId),
      () => this.simulateGestureCapture(userId),
      () => this.simulateGameSession(userId),
      () => this.simulateProgressView(userId),
      () => this.simulateLogout(userId)
    ];

    for (const action of userActions) {
      try {
        await action();
        await this.wait(this.getRandomThinkTime());
      } catch (error) {
        this.metrics.errors.push({
          userId,
          action: action.name,
          error: error.message,
          timestamp: Date.now()
        });
      }
    }
  }

  async simulateLogin(userId) {
    const startTime = Date.now();
    
    // Mock login request
    const mockResponse = await this.makeRequest('POST', '/api/auth/login', {
      email: `user${userId}@test.com`,
      password: 'password123'
    });

    const responseTime = Date.now() - startTime;
    this.recordMetrics(responseTime, mockResponse.success);

    return mockResponse;
  }

  async simulateGestureCapture(userId) {
    const gestureCount = Math.floor(Math.random() * 5) + 1; // 1-5 gestures
    
    for (let i = 0; i < gestureCount; i++) {
      const startTime = Date.now();
      
      const mockGestureData = {
        gestureLabel: this.getRandomGesture(),
        landmarks: this.generateMockLandmarks(),
        userId: userId
      };

      const mockResponse = await this.makeRequest('POST', '/api/gestures/save', mockGestureData);
      
      const responseTime = Date.now() - startTime;
      this.recordMetrics(responseTime, mockResponse.success);

      await this.wait(500); // Small delay between gestures
    }
  }

  async simulateGameSession(userId) {
    // Create game session
    const startTime = Date.now();
    const sessionResponse = await this.makeRequest('POST', '/api/sessions/create', {
      userId: userId
    });
    
    let responseTime = Date.now() - startTime;
    this.recordMetrics(responseTime, sessionResponse.success);

    if (!sessionResponse.success) return;

    // Simulate game rounds
    const rounds = Math.floor(Math.random() * 10) + 5; // 5-15 rounds
    
    for (let round = 0; round < rounds; round++) {
      const roundStartTime = Date.now();
      
      const gameResult = {
        sessionId: sessionResponse.data.sessionId,
        question: `Round ${round + 1}`,
        userAnswer: Math.floor(Math.random() * 4),
        correctAnswer: Math.floor(Math.random() * 4),
        responseTime: Math.random() * 3000 + 500 // 500-3500ms
      };

      const resultResponse = await this.makeRequest('POST', '/api/results/save', gameResult);
      
      responseTime = Date.now() - roundStartTime;
      this.recordMetrics(responseTime, resultResponse.success);

      await this.wait(this.getRandomThinkTime());
    }

    // Update session metrics
    const sessionEndTime = Date.now();
    const sessionMetrics = {
      accuracy: Math.random() * 0.4 + 0.6, // 60-100%
      reactionTime: Math.random() * 1000 + 800, // 800-1800ms
      steadiness: Math.random() * 0.3 + 0.7, // 70-100%
      dexterityScore: Math.floor(Math.random() * 40) + 60 // 60-100
    };

    const updateResponse = await this.makeRequest('PUT', `/api/sessions/${sessionResponse.data.sessionId}`, sessionMetrics);
    
    responseTime = Date.now() - sessionEndTime;
    this.recordMetrics(responseTime, updateResponse.success);
  }

  async simulateProgressView(userId) {
    const startTime = Date.now();
    
    const progressResponse = await this.makeRequest('GET', '/api/progress', {
      userId: userId
    });

    const responseTime = Date.now() - startTime;
    this.recordMetrics(responseTime, progressResponse.success);

    return progressResponse;
  }

  async simulateLogout(userId) {
    const startTime = Date.now();
    
    const logoutResponse = await this.makeRequest('POST', '/api/auth/logout', {
      userId: userId
    });

    const responseTime = Date.now() - startTime;
    this.recordMetrics(responseTime, logoutResponse.success);

    return logoutResponse;
  }

  // Mock HTTP request
  async makeRequest(method, endpoint, data = null) {
    this.metrics.totalRequests++;
    
    // Simulate network latency
    const networkLatency = Math.random() * 100 + 50; // 50-150ms
    await this.wait(networkLatency);

    // Simulate different response scenarios
    const successRate = 0.95; // 95% success rate
    const isSuccess = Math.random() < successRate;

    if (isSuccess) {
      this.metrics.successfulRequests++;
      return {
        success: true,
        status: 200,
        data: this.generateMockResponseData(endpoint),
        responseTime: networkLatency
      };
    } else {
      this.metrics.failedRequests++;
      return {
        success: false,
        status: this.getRandomErrorStatus(),
        error: 'Simulated error',
        responseTime: networkLatency
      };
    }
  }

  recordMetrics(responseTime, success) {
    this.metrics.responseTimes.push(responseTime);
    
    if (responseTime > this.metrics.maxResponseTime) {
      this.metrics.maxResponseTime = responseTime;
    }
    
    if (responseTime < this.metrics.minResponseTime) {
      this.metrics.minResponseTime = responseTime;
    }

    // Update average response time
    this.metrics.averageResponseTime = 
      this.metrics.responseTimes.reduce((a, b) => a + b, 0) / this.metrics.responseTimes.length;
  }

  generateMockLandmarks() {
    return Array(21).fill().map(() => ({
      x: Math.random(),
      y: Math.random(),
      z: Math.random()
    }));
  }

  getRandomGesture() {
    const gestures = ['hello', 'goodbye', 'yes', 'no', 'thank_you', 'please', 'sorry', 'help'];
    return gestures[Math.floor(Math.random() * gestures.length)];
  }

  getRandomThinkTime() {
    // Simulate realistic user think time (1-5 seconds)
    return Math.random() * 4000 + 1000;
  }

  getRandomErrorStatus() {
    const errorStatuses = [400, 401, 403, 404, 429, 500, 502, 503];
    return errorStatuses[Math.floor(Math.random() * errorStatuses.length)];
  }

  generateMockResponseData(endpoint) {
    switch (endpoint) {
      case '/api/auth/login':
        return {
          token: 'mock-jwt-token',
          user: { id: 'user-id', username: 'testuser' }
        };
      case '/api/sessions/create':
        return {
          sessionId: `session-${Date.now()}`,
          message: 'Session created'
        };
      case '/api/progress':
        return {
          totalSessions: Math.floor(Math.random() * 50) + 10,
          averageAccuracy: Math.random() * 0.4 + 0.6,
          averageReactionTime: Math.random() * 1000 + 800,
          dexterityScore: Math.floor(Math.random() * 40) + 60
        };
      default:
        return { success: true };
    }
  }

  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Run load test with gradual ramp-up
  async runLoadTest() {
    console.log(`Starting load test with ${this.concurrentUsers} users...`);
    
    const startTime = Date.now();
    const userPromises = [];
    
    // Gradual ramp-up
    const rampUpInterval = this.rampUpTime / this.concurrentUsers;
    
    for (let i = 0; i < this.concurrentUsers; i++) {
      setTimeout(() => {
        const userPromise = this.simulateUserJourney(i);
        userPromises.push(userPromise);
      }, i * rampUpInterval);
    }

    // Wait for all users to complete or timeout
    await Promise.allSettled(userPromises);
    
    const endTime = Date.now();
    const totalTestTime = endTime - startTime;

    return this.generateLoadTestReport(totalTestTime);
  }

  generateLoadTestReport(totalTestTime) {
    const report = {
      testConfiguration: {
        concurrentUsers: this.concurrentUsers,
        testDuration: totalTestTime,
        rampUpTime: this.rampUpTime,
        thinkTime: this.thinkTime
      },
      metrics: {
        ...this.metrics,
        requestsPerSecond: (this.metrics.totalRequests / (totalTestTime / 1000)).toFixed(2),
        successRate: ((this.metrics.successfulRequests / this.metrics.totalRequests) * 100).toFixed(2),
        errorRate: ((this.metrics.failedRequests / this.metrics.totalRequests) * 100).toFixed(2)
      },
      performance: {
        averageResponseTime: Math.round(this.metrics.averageResponseTime),
        maxResponseTime: this.metrics.maxResponseTime,
        minResponseTime: this.metrics.minResponseTime === Infinity ? 0 : this.metrics.minResponseTime,
        p95ResponseTime: this.calculatePercentile(this.metrics.responseTimes, 95),
        p99ResponseTime: this.calculatePercentile(this.metrics.responseTimes, 99)
      },
      errors: this.metrics.errors,
      recommendations: this.generateRecommendations()
    };

    return report;
  }

  calculatePercentile(values, percentile) {
    if (values.length === 0) return 0;
    
    const sorted = values.slice().sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index] || 0;
  }

  generateRecommendations() {
    const recommendations = [];
    
    if (this.metrics.averageResponseTime > 500) {
      recommendations.push('Consider optimizing API response times - average exceeds 500ms');
    }
    
    if ((this.metrics.failedRequests / this.metrics.totalRequests) > 0.05) {
      recommendations.push('Error rate exceeds 5% - investigate and improve error handling');
    }
    
    if (this.metrics.maxResponseTime > 2000) {
      recommendations.push('Maximum response time exceeds 2 seconds - check for performance bottlenecks');
    }
    
    if (this.metrics.errors.length > 0) {
      const errorTypes = [...new Set(this.metrics.errors.map(e => e.error))];
      recommendations.push(`Address the following error types: ${errorTypes.join(', ')}`);
    }

    return recommendations;
  }
}

// Utility functions for performance testing
export const PerformanceUtils = {
  // Measure function execution time
  measureExecutionTime: async (fn, iterations = 1) => {
    const times = [];
    
    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      await fn();
      const end = performance.now();
      times.push(end - start);
    }

    return {
      average: times.reduce((a, b) => a + b, 0) / times.length,
      min: Math.min(...times),
      max: Math.max(...times),
      times: times
    };
  },

  // Generate realistic test data
  generateTestUsers: (count) => {
    return Array(count).fill().map((_, i) => ({
      id: `user-${i}`,
      username: `testuser${i}`,
      email: `user${i}@test.com`,
      password: 'password123'
    }));
  },

  // Memory usage monitoring
  monitorMemoryUsage: () => {
    if (typeof process !== 'undefined' && process.memoryUsage) {
      const usage = process.memoryUsage();
      return {
        heapUsed: Math.round(usage.heapUsed / 1024 / 1024), // MB
        heapTotal: Math.round(usage.heapTotal / 1024 / 1024), // MB
        external: Math.round(usage.external / 1024 / 1024), // MB
        rss: Math.round(usage.rss / 1024 / 1024) // MB
      };
    }
    return null;
  },

  // CPU usage simulation
  simulateCPULoad: (duration = 1000) => {
    const start = Date.now();
    while (Date.now() - start < duration) {
      // Busy wait to simulate CPU load
      Math.random();
    }
  }
};

export default LoadTestSimulator;