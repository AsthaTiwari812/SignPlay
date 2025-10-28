/**
 * Error Reporting System
 * Provides comprehensive error tracking and reporting for production
 */

import logger from './logger.js';

class ErrorReporter {
  constructor(options = {}) {
    this.maxErrors = options.maxErrors || 100;
    this.reportingInterval = options.reportingInterval || 300000; // 5 minutes
    this.errors = [];
    this.errorCounts = new Map();
    this.lastReportTime = Date.now();
    
    // Start periodic reporting
    this.startPeriodicReporting();
    
    // Handle uncaught exceptions
    this.setupGlobalErrorHandlers();
  }

  /**
   * Setup global error handlers
   */
  setupGlobalErrorHandlers() {
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      this.reportError(error, {
        type: 'uncaughtException',
        fatal: true,
      });
      
      // Log and exit gracefully
      logger.error('Uncaught exception - shutting down', { error: error.message });
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      this.reportError(new Error(reason), {
        type: 'unhandledRejection',
        promise: promise.toString(),
      });
    });

    // Handle warnings
    process.on('warning', (warning) => {
      this.reportWarning(warning.message, {
        name: warning.name,
        stack: warning.stack,
      });
    });
  }

  /**
   * Report an error
   */
  reportError(error, context = {}) {
    const errorReport = {
      timestamp: new Date().toISOString(),
      message: error.message,
      name: error.name,
      stack: error.stack,
      context,
      id: this.generateErrorId(),
    };

    // Add to errors array
    this.errors.push(errorReport);
    
    // Maintain max errors limit
    if (this.errors.length > this.maxErrors) {
      this.errors.shift();
    }

    // Update error counts
    const errorKey = `${error.name}:${error.message}`;
    this.errorCounts.set(errorKey, (this.errorCounts.get(errorKey) || 0) + 1);

    // Log the error
    logger.error('Error reported', {
      errorId: errorReport.id,
      error: error.message,
      context,
    });

    return errorReport.id;
  }

  /**
   * Report a warning
   */
  reportWarning(message, context = {}) {
    const warningReport = {
      timestamp: new Date().toISOString(),
      message,
      context,
      type: 'warning',
    };

    logger.warn('Warning reported', warningReport);
  }

  /**
   * Generate unique error ID
   */
  generateErrorId() {
    return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get error statistics
   */
  getErrorStats() {
    const now = Date.now();
    const oneHourAgo = now - (60 * 60 * 1000);
    const oneDayAgo = now - (24 * 60 * 60 * 1000);

    const recentErrors = this.errors.filter(e => 
      new Date(e.timestamp).getTime() > oneHourAgo
    );

    const dailyErrors = this.errors.filter(e => 
      new Date(e.timestamp).getTime() > oneDayAgo
    );

    const topErrors = Array.from(this.errorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([error, count]) => ({ error, count }));

    return {
      total: this.errors.length,
      lastHour: recentErrors.length,
      lastDay: dailyErrors.length,
      topErrors,
      uniqueErrors: this.errorCounts.size,
    };
  }

  /**
   * Get recent errors
   */
  getRecentErrors(limit = 10) {
    return this.errors
      .slice(-limit)
      .reverse()
      .map(error => ({
        id: error.id,
        timestamp: error.timestamp,
        message: error.message,
        name: error.name,
        context: error.context,
      }));
  }

  /**
   * Clear old errors
   */
  clearOldErrors(maxAge = 24 * 60 * 60 * 1000) { // 24 hours
    const cutoff = Date.now() - maxAge;
    
    this.errors = this.errors.filter(error => 
      new Date(error.timestamp).getTime() > cutoff
    );

    logger.info('Cleared old errors', { 
      remaining: this.errors.length,
      maxAge: `${maxAge / 1000 / 60 / 60}h`,
    });
  }

  /**
   * Start periodic reporting
   */
  startPeriodicReporting() {
    setInterval(() => {
      this.generatePeriodicReport();
      this.clearOldErrors();
    }, this.reportingInterval);

    logger.info(`Started periodic error reporting (interval: ${this.reportingInterval}ms)`);
  }

  /**
   * Generate periodic error report
   */
  generatePeriodicReport() {
    const stats = this.getErrorStats();
    
    if (stats.total > 0) {
      logger.info('Periodic error report', {
        stats,
        reportInterval: `${this.reportingInterval / 1000 / 60}min`,
      });

      // Alert if error rate is high
      if (stats.lastHour > 10) {
        logger.warn('High error rate detected', {
          errorsLastHour: stats.lastHour,
          threshold: 10,
        });
      }
    }
  }

  /**
   * Express error handler middleware
   */
  expressErrorHandler() {
    return (error, req, res, next) => {
      const errorId = this.reportError(error, {
        url: req.url,
        method: req.method,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        body: req.body,
        params: req.params,
        query: req.query,
      });

      // Send error response
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        error: {
          message: process.env.NODE_ENV === 'production' 
            ? 'Internal server error' 
            : error.message,
          id: errorId,
          timestamp: new Date().toISOString(),
        },
      });
    };
  }

  /**
   * Create error boundary for React components
   */
  createErrorBoundary() {
    return {
      componentDidCatch: (error, errorInfo) => {
        this.reportError(error, {
          type: 'react-error-boundary',
          componentStack: errorInfo.componentStack,
        });
      },
    };
  }
}

// Create default error reporter instance
const errorReporter = new ErrorReporter();

export default errorReporter;
export { ErrorReporter };