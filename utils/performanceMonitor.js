/**
 * Performance Monitoring System
 * Tracks application performance metrics and identifies bottlenecks
 */

import { performance } from 'perf_hooks';
import logger from './logger.js';
import analytics from './analytics.js';

class PerformanceMonitor {
  constructor(options = {}) {
    this.enabled = options.enabled !== false;
    this.sampleRate = options.sampleRate || 0.1; // 10% sampling
    this.maxMetrics = options.maxMetrics || 1000;
    this.reportingInterval = options.reportingInterval || 300000; // 5 minutes
    
    this.metrics = [];
    this.timers = new Map();
    this.counters = new Map();
    this.gauges = new Map();
    
    // Performance thresholds
    this.thresholds = {
      apiResponseTime: 1000, // 1 second
      pageLoadTime: 3000, // 3 seconds
      gestureProcessingTime: 100, // 100ms
      databaseQueryTime: 500, // 500ms
      memoryUsage: 0.8, // 80% of available memory
    };
    
    // Start periodic reporting
    if (this.enabled) {
      this.startPeriodicReporting();
    }
  }

  /**
   * Check if metric should be sampled
   */
  shouldSample() {
    return Math.random() < this.sampleRate;
  }

  /**
   * Start timing an operation
   */
  startTimer(name, metadata = {}) {
    if (!this.enabled) return;

    const timer = {
      name,
      startTime: performance.now(),
      metadata,
      id: `${name}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };

    this.timers.set(timer.id, timer);
    return timer.id;
  }

  /**
   * End timing an operation
   */
  endTimer(timerId) {
    if (!this.enabled || !timerId) return;

    const timer = this.timers.get(timerId);
    if (!timer) return;

    const duration = performance.now() - timer.startTime;
    this.timers.delete(timerId);

    const metric = {
      type: 'timer',
      name: timer.name,
      value: duration,
      unit: 'ms',
      timestamp: new Date().toISOString(),
      metadata: timer.metadata,
    };

    this.recordMetric(metric);

    // Check against thresholds
    this.checkThreshold(timer.name, duration);

    return duration;
  }

  /**
   * Record a counter metric
   */
  incrementCounter(name, value = 1, metadata = {}) {
    if (!this.enabled) return;

    const currentValue = this.counters.get(name) || 0;
    const newValue = currentValue + value;
    this.counters.set(name, newValue);

    if (this.shouldSample()) {
      const metric = {
        type: 'counter',
        name,
        value: newValue,
        increment: value,
        timestamp: new Date().toISOString(),
        metadata,
      };

      this.recordMetric(metric);
    }
  }

  /**
   * Record a gauge metric
   */
  recordGauge(name, value, metadata = {}) {
    if (!this.enabled) return;

    this.gauges.set(name, value);

    if (this.shouldSample()) {
      const metric = {
        type: 'gauge',
        name,
        value,
        timestamp: new Date().toISOString(),
        metadata,
      };

      this.recordMetric(metric);
    }
  }

  /**
   * Record a histogram metric
   */
  recordHistogram(name, value, metadata = {}) {
    if (!this.enabled || !this.shouldSample()) return;

    const metric = {
      type: 'histogram',
      name,
      value,
      timestamp: new Date().toISOString(),
      metadata,
    };

    this.recordMetric(metric);
  }

  /**
   * Record system metrics
   */
  recordSystemMetrics() {
    if (!this.enabled) return;

    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    // Memory metrics
    this.recordGauge('system.memory.rss', memoryUsage.rss);
    this.recordGauge('system.memory.heapUsed', memoryUsage.heapUsed);
    this.recordGauge('system.memory.heapTotal', memoryUsage.heapTotal);
    this.recordGauge('system.memory.external', memoryUsage.external);

    // CPU metrics
    this.recordGauge('system.cpu.user', cpuUsage.user);
    this.recordGauge('system.cpu.system', cpuUsage.system);

    // Process metrics
    this.recordGauge('system.uptime', process.uptime());
    this.recordGauge('system.pid', process.pid);

    // Event loop lag
    const start = performance.now();
    setImmediate(() => {
      const lag = performance.now() - start;
      this.recordGauge('system.eventLoopLag', lag);
    });
  }

  /**
   * Monitor API endpoint performance
   */
  monitorApiEndpoint(req, res, next) {
    if (!this.enabled) return next();

    const timerId = this.startTimer('api.responseTime', {
      endpoint: req.path,
      method: req.method,
      userAgent: req.get('User-Agent'),
    });

    // Track request size
    if (req.body) {
      const requestSize = JSON.stringify(req.body).length;
      this.recordHistogram('api.requestSize', requestSize, {
        endpoint: req.path,
        method: req.method,
      });
    }

    res.on('finish', () => {
      const duration = this.endTimer(timerId);
      
      // Track response metrics
      this.incrementCounter('api.requests', 1, {
        endpoint: req.path,
        method: req.method,
        statusCode: res.statusCode,
      });

      if (res.statusCode >= 400) {
        this.incrementCounter('api.errors', 1, {
          endpoint: req.path,
          method: req.method,
          statusCode: res.statusCode,
        });
      }

      // Track to analytics
      analytics.trackPerformance({
        metric: 'api_response_time',
        value: duration,
        unit: 'ms',
        page: req.path,
        userId: req.userId,
        sessionId: req.sessionId,
      });
    });

    next();
  }

  /**
   * Monitor database query performance
   */
  monitorDatabaseQuery(operation, collection) {
    if (!this.enabled) return { end: () => {} };

    const timerId = this.startTimer('database.queryTime', {
      operation,
      collection,
    });

    return {
      end: () => {
        const duration = this.endTimer(timerId);
        
        this.incrementCounter('database.queries', 1, {
          operation,
          collection,
        });

        return duration;
      },
    };
  }

  /**
   * Monitor gesture processing performance
   */
  monitorGestureProcessing(gestureType) {
    if (!this.enabled) return { end: () => {} };

    const timerId = this.startTimer('gesture.processingTime', {
      gestureType,
    });

    return {
      end: () => {
        const duration = this.endTimer(timerId);
        
        this.incrementCounter('gesture.processed', 1, {
          gestureType,
        });

        return duration;
      },
    };
  }

  /**
   * Record metric
   */
  recordMetric(metric) {
    this.metrics.push(metric);

    // Maintain max metrics limit
    if (this.metrics.length > this.maxMetrics) {
      this.metrics.shift();
    }

    // Log significant metrics
    if (metric.type === 'timer' && metric.value > 1000) {
      logger.warn('Slow operation detected', metric);
    }
  }

  /**
   * Check performance thresholds
   */
  checkThreshold(metricName, value) {
    const threshold = this.thresholds[metricName];
    if (!threshold) return;

    if (value > threshold) {
      logger.warn('Performance threshold exceeded', {
        metric: metricName,
        value,
        threshold,
        exceedBy: value - threshold,
      });

      // Track threshold violation
      this.incrementCounter('performance.thresholdViolations', 1, {
        metric: metricName,
        value,
        threshold,
      });
    }
  }

  /**
   * Get performance summary
   */
  getSummary() {
    const now = Date.now();
    const oneHourAgo = now - (60 * 60 * 1000);

    const recentMetrics = this.metrics.filter(m => 
      new Date(m.timestamp).getTime() > oneHourAgo
    );

    // Calculate averages for timer metrics
    const timerMetrics = recentMetrics.filter(m => m.type === 'timer');
    const averages = {};
    
    timerMetrics.forEach(metric => {
      if (!averages[metric.name]) {
        averages[metric.name] = { sum: 0, count: 0 };
      }
      averages[metric.name].sum += metric.value;
      averages[metric.name].count++;
    });

    Object.keys(averages).forEach(name => {
      averages[name] = averages[name].sum / averages[name].count;
    });

    return {
      totalMetrics: this.metrics.length,
      recentMetrics: recentMetrics.length,
      activeTimers: this.timers.size,
      counters: Object.fromEntries(this.counters),
      gauges: Object.fromEntries(this.gauges),
      averages,
      thresholds: this.thresholds,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Get metrics by type
   */
  getMetricsByType(type, limit = 100) {
    return this.metrics
      .filter(m => m.type === type)
      .slice(-limit)
      .reverse();
  }

  /**
   * Clear old metrics
   */
  clearOldMetrics(maxAge = 24 * 60 * 60 * 1000) { // 24 hours
    const cutoff = Date.now() - maxAge;
    
    this.metrics = this.metrics.filter(metric => 
      new Date(metric.timestamp).getTime() > cutoff
    );

    logger.info('Cleared old performance metrics', { 
      remaining: this.metrics.length,
      maxAge: `${maxAge / 1000 / 60 / 60}h`,
    });
  }

  /**
   * Start periodic reporting
   */
  startPeriodicReporting() {
    setInterval(() => {
      this.recordSystemMetrics();
      this.generatePeriodicReport();
      this.clearOldMetrics();
    }, this.reportingInterval);

    logger.info(`Performance monitoring started (interval: ${this.reportingInterval}ms)`);
  }

  /**
   * Generate periodic performance report
   */
  generatePeriodicReport() {
    const summary = this.getSummary();
    
    logger.info('Performance report', {
      summary,
      reportInterval: `${this.reportingInterval / 1000 / 60}min`,
    });

    // Alert on high resource usage
    const memoryUsage = this.gauges.get('system.memory.heapUsed') || 0;
    const memoryTotal = this.gauges.get('system.memory.heapTotal') || 1;
    const memoryPercent = memoryUsage / memoryTotal;

    if (memoryPercent > this.thresholds.memoryUsage) {
      logger.warn('High memory usage detected', {
        memoryPercent: (memoryPercent * 100).toFixed(2) + '%',
        threshold: (this.thresholds.memoryUsage * 100).toFixed(2) + '%',
      });
    }
  }
}

// Create default performance monitor instance
const performanceMonitor = new PerformanceMonitor({
  enabled: true,
  sampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
});

export default performanceMonitor;
export { PerformanceMonitor };