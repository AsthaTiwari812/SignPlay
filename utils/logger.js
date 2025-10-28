/**
 * Production Logging System
 * Provides structured logging with different levels and output formats
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class Logger {
  constructor(options = {}) {
    this.level = options.level || process.env.LOG_LEVEL || 'info';
    this.format = options.format || process.env.LOG_FORMAT || 'json';
    this.enableConsole = options.enableConsole !== false;
    this.enableFile = options.enableFile !== false;
    this.logDirectory = options.logDirectory || path.join(__dirname, '../logs');
    
    // Log levels (higher number = more verbose)
    this.levels = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3,
    };

    // Ensure log directory exists
    if (this.enableFile) {
      this.ensureLogDirectory();
    }
  }

  /**
   * Ensure log directory exists
   */
  ensureLogDirectory() {
    try {
      if (!fs.existsSync(this.logDirectory)) {
        fs.mkdirSync(this.logDirectory, { recursive: true });
      }
    } catch (error) {
      console.error('Failed to create log directory:', error);
      this.enableFile = false;
    }
  }

  /**
   * Check if log level should be output
   */
  shouldLog(level) {
    return this.levels[level] <= this.levels[this.level];
  }

  /**
   * Format log message
   */
  formatMessage(level, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level: level.toUpperCase(),
      message,
      ...meta,
    };

    if (this.format === 'json') {
      return JSON.stringify(logEntry);
    } else {
      // Human-readable format
      const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
      return `[${timestamp}] ${level.toUpperCase()}: ${message}${metaStr}`;
    }
  }

  /**
   * Write log to file
   */
  writeToFile(level, formattedMessage) {
    if (!this.enableFile) return;

    try {
      const date = new Date().toISOString().split('T')[0];
      const filename = `${date}-${level}.log`;
      const filepath = path.join(this.logDirectory, filename);
      
      fs.appendFileSync(filepath, formattedMessage + '\n');
    } catch (error) {
      console.error('Failed to write to log file:', error);
    }
  }

  /**
   * Log message with specified level
   */
  log(level, message, meta = {}) {
    if (!this.shouldLog(level)) return;

    const formattedMessage = this.formatMessage(level, message, meta);

    // Console output
    if (this.enableConsole) {
      const consoleMethod = level === 'error' ? 'error' : 
                           level === 'warn' ? 'warn' : 'log';
      console[consoleMethod](formattedMessage);
    }

    // File output
    this.writeToFile(level, formattedMessage);
  }

  /**
   * Error logging
   */
  error(message, meta = {}) {
    this.log('error', message, meta);
  }

  /**
   * Warning logging
   */
  warn(message, meta = {}) {
    this.log('warn', message, meta);
  }

  /**
   * Info logging
   */
  info(message, meta = {}) {
    this.log('info', message, meta);
  }

  /**
   * Debug logging
   */
  debug(message, meta = {}) {
    this.log('debug', message, meta);
  }

  /**
   * Log HTTP request
   */
  logRequest(req, res, responseTime) {
    const meta = {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      responseTime: `${responseTime}ms`,
      userAgent: req.get('User-Agent'),
      ip: req.ip || req.connection.remoteAddress,
    };

    const level = res.statusCode >= 400 ? 'error' : 'info';
    this.log(level, `${req.method} ${req.url} ${res.statusCode}`, meta);
  }

  /**
   * Log application error
   */
  logError(error, context = {}) {
    const meta = {
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
      },
      ...context,
    };

    this.error('Application error occurred', meta);
  }

  /**
   * Log performance metric
   */
  logPerformance(operation, duration, meta = {}) {
    this.info(`Performance: ${operation}`, {
      operation,
      duration: `${duration}ms`,
      ...meta,
    });
  }

  /**
   * Log security event
   */
  logSecurity(event, meta = {}) {
    this.warn(`Security event: ${event}`, {
      event,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  }
}

// Create default logger instance
const logger = new Logger();

export default logger;
export { Logger };