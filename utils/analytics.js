/**
 * Analytics System
 * Provides user analytics and usage tracking for production
 */

import logger from './logger.js';

class Analytics {
  constructor(options = {}) {
    this.enabled = options.enabled !== false && process.env.NODE_ENV === 'production';
    this.apiKey = options.apiKey || process.env.ANALYTICS_API_KEY;
    this.sampleRate = options.sampleRate || 0.1; // 10% sampling by default
    this.maxEvents = options.maxEvents || 1000;
    this.flushInterval = options.flushInterval || 60000; // 1 minute
    
    this.events = [];
    this.userSessions = new Map();
    this.metrics = {
      pageViews: 0,
      uniqueUsers: new Set(),
      apiCalls: 0,
      errors: 0,
      gestureCaptures: 0,
      gameSessions: 0,
    };
    
    // Start periodic flushing
    if (this.enabled) {
      this.startPeriodicFlush();
    }
  }

  /**
   * Check if event should be sampled
   */
  shouldSample() {
    return Math.random() < this.sampleRate;
  }

  /**
   * Track page view
   */
  trackPageView(data) {
    if (!this.enabled || !this.shouldSample()) return;

    const event = {
      type: 'page_view',
      timestamp: new Date().toISOString(),
      page: data.page,
      userId: data.userId,
      sessionId: data.sessionId,
      userAgent: data.userAgent,
      referrer: data.referrer,
      loadTime: data.loadTime,
    };

    this.addEvent(event);
    this.metrics.pageViews++;
    
    if (data.userId) {
      this.metrics.uniqueUsers.add(data.userId);
    }
  }

  /**
   * Track user action
   */
  trackAction(data) {
    if (!this.enabled || !this.shouldSample()) return;

    const event = {
      type: 'user_action',
      timestamp: new Date().toISOString(),
      action: data.action,
      category: data.category,
      label: data.label,
      value: data.value,
      userId: data.userId,
      sessionId: data.sessionId,
      metadata: data.metadata || {},
    };

    this.addEvent(event);
  }

  /**
   * Track API call
   */
  trackApiCall(data) {
    if (!this.enabled) return;

    const event = {
      type: 'api_call',
      timestamp: new Date().toISOString(),
      endpoint: data.endpoint,
      method: data.method,
      statusCode: data.statusCode,
      responseTime: data.responseTime,
      userId: data.userId,
      userAgent: data.userAgent,
      ip: data.ip,
    };

    this.addEvent(event);
    this.metrics.apiCalls++;
  }

  /**
   * Track error
   */
  trackError(data) {
    if (!this.enabled) return;

    const event = {
      type: 'error',
      timestamp: new Date().toISOString(),
      error: data.error,
      stack: data.stack,
      url: data.url,
      userId: data.userId,
      sessionId: data.sessionId,
      userAgent: data.userAgent,
      severity: data.severity || 'error',
    };

    this.addEvent(event);
    this.metrics.errors++;
  }

  /**
   * Track gesture capture
   */
  trackGestureCapture(data) {
    if (!this.enabled || !this.shouldSample()) return;

    const event = {
      type: 'gesture_capture',
      timestamp: new Date().toISOString(),
      gestureLabel: data.gestureLabel,
      quality: data.quality,
      handedness: data.handedness,
      captureTime: data.captureTime,
      userId: data.userId,
      sessionId: data.sessionId,
    };

    this.addEvent(event);
    this.metrics.gestureCaptures++;
  }

  /**
   * Track game session
   */
  trackGameSession(data) {
    if (!this.enabled || !this.shouldSample()) return;

    const event = {
      type: 'game_session',
      timestamp: new Date().toISOString(),
      sessionType: data.sessionType,
      difficulty: data.difficulty,
      duration: data.duration,
      accuracy: data.accuracy,
      score: data.score,
      questionsAnswered: data.questionsAnswered,
      userId: data.userId,
      sessionId: data.sessionId,
    };

    this.addEvent(event);
    this.metrics.gameSessions++;
  }

  /**
   * Track performance metric
   */
  trackPerformance(data) {
    if (!this.enabled || !this.shouldSample()) return;

    const event = {
      type: 'performance',
      timestamp: new Date().toISOString(),
      metric: data.metric,
      value: data.value,
      unit: data.unit,
      page: data.page,
      userId: data.userId,
      sessionId: data.sessionId,
    };

    this.addEvent(event);
  }

  /**
   * Start user session
   */
  startSession(userId, sessionData = {}) {
    if (!this.enabled) return;

    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const session = {
      sessionId,
      userId,
      startTime: new Date().toISOString(),
      userAgent: sessionData.userAgent,
      ip: sessionData.ip,
      referrer: sessionData.referrer,
      events: [],
    };

    this.userSessions.set(sessionId, session);

    this.trackAction({
      action: 'session_start',
      category: 'session',
      userId,
      sessionId,
      metadata: sessionData,
    });

    return sessionId;
  }

  /**
   * End user session
   */
  endSession(sessionId) {
    if (!this.enabled) return;

    const session = this.userSessions.get(sessionId);
    if (!session) return;

    const duration = Date.now() - new Date(session.startTime).getTime();

    this.trackAction({
      action: 'session_end',
      category: 'session',
      userId: session.userId,
      sessionId,
      metadata: {
        duration,
        eventCount: session.events.length,
      },
    });

    this.userSessions.delete(sessionId);
  }

  /**
   * Add event to queue
   */
  addEvent(event) {
    this.events.push(event);

    // Add to user session if exists
    const session = this.userSessions.get(event.sessionId);
    if (session) {
      session.events.push(event);
    }

    // Flush if queue is full
    if (this.events.length >= this.maxEvents) {
      this.flush();
    }
  }

  /**
   * Get analytics summary
   */
  getSummary() {
    return {
      enabled: this.enabled,
      sampleRate: this.sampleRate,
      queuedEvents: this.events.length,
      activeSessions: this.userSessions.size,
      metrics: {
        ...this.metrics,
        uniqueUsers: this.metrics.uniqueUsers.size,
      },
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Get user session data
   */
  getUserSession(sessionId) {
    return this.userSessions.get(sessionId);
  }

  /**
   * Flush events to storage/external service
   */
  async flush() {
    if (this.events.length === 0) return;

    const eventsToFlush = [...this.events];
    this.events = [];

    try {
      // Log events for now (in production, send to analytics service)
      logger.info('Analytics flush', {
        eventCount: eventsToFlush.length,
        summary: this.getSummary(),
      });

      // In production, you would send events to your analytics service
      // await this.sendToAnalyticsService(eventsToFlush);

      // Store events locally for backup
      await this.storeEventsLocally(eventsToFlush);

    } catch (error) {
      logger.error('Analytics flush failed', { error: error.message });
      
      // Re-add events to queue if flush failed
      this.events.unshift(...eventsToFlush);
    }
  }

  /**
   * Store events locally as backup
   */
  async storeEventsLocally(events) {
    try {
      const fs = await import('fs');
      const path = await import('path');
      
      const analyticsDir = path.join(process.cwd(), 'logs', 'analytics');
      
      // Ensure directory exists
      if (!fs.existsSync(analyticsDir)) {
        fs.mkdirSync(analyticsDir, { recursive: true });
      }

      const date = new Date().toISOString().split('T')[0];
      const filename = `analytics-${date}.jsonl`;
      const filepath = path.join(analyticsDir, filename);

      // Append events as JSON lines
      const eventLines = events.map(event => JSON.stringify(event)).join('\n') + '\n';
      fs.appendFileSync(filepath, eventLines);

    } catch (error) {
      logger.error('Failed to store analytics events locally', { error: error.message });
    }
  }

  /**
   * Start periodic flushing
   */
  startPeriodicFlush() {
    setInterval(() => {
      this.flush();
    }, this.flushInterval);

    logger.info(`Analytics periodic flush started (interval: ${this.flushInterval}ms)`);
  }

  /**
   * Express middleware for automatic tracking
   */
  middleware() {
    return (req, res, next) => {
      const startTime = Date.now();

      // Track API call on response
      res.on('finish', () => {
        const responseTime = Date.now() - startTime;
        
        this.trackApiCall({
          endpoint: req.path,
          method: req.method,
          statusCode: res.statusCode,
          responseTime,
          userId: req.userId,
          userAgent: req.get('User-Agent'),
          ip: req.ip,
        });
      });

      next();
    };
  }
}

// Create default analytics instance
const analytics = new Analytics({
  enabled: process.env.NODE_ENV === 'production',
  apiKey: process.env.ANALYTICS_API_KEY,
});

export default analytics;
export { Analytics };