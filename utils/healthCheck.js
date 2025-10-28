/**
 * Health Check System
 * Provides comprehensive health monitoring for the application
 */

import mongoose from 'mongoose';
import fs from 'fs';
import os from 'os';
import { performance } from 'perf_hooks';
import logger from './logger.js';

class HealthChecker {
  constructor() {
    this.checks = new Map();
    this.lastResults = new Map();
    this.startTime = Date.now();
    
    // Register default health checks
    this.registerDefaultChecks();
  }

  /**
   * Register default health checks
   */
  registerDefaultChecks() {
    this.registerCheck('application', this.checkApplication.bind(this));
    this.registerCheck('database', this.checkDatabase.bind(this));
    this.registerCheck('memory', this.checkMemory.bind(this));
    this.registerCheck('disk', this.checkDisk.bind(this));
    this.registerCheck('dependencies', this.checkDependencies.bind(this));
  }

  /**
   * Register a health check
   */
  registerCheck(name, checkFunction) {
    this.checks.set(name, checkFunction);
  }

  /**
   * Run a specific health check
   */
  async runCheck(name) {
    const checkFunction = this.checks.get(name);
    if (!checkFunction) {
      throw new Error(`Health check '${name}' not found`);
    }

    const startTime = performance.now();
    try {
      const result = await checkFunction();
      const duration = performance.now() - startTime;
      
      const healthResult = {
        name,
        status: 'healthy',
        duration: Math.round(duration),
        timestamp: new Date().toISOString(),
        ...result,
      };

      this.lastResults.set(name, healthResult);
      return healthResult;
    } catch (error) {
      const duration = performance.now() - startTime;
      
      const healthResult = {
        name,
        status: 'unhealthy',
        duration: Math.round(duration),
        timestamp: new Date().toISOString(),
        error: error.message,
      };

      this.lastResults.set(name, healthResult);
      logger.error(`Health check failed: ${name}`, { error: error.message });
      return healthResult;
    }
  }

  /**
   * Run all health checks
   */
  async runAllChecks() {
    const results = {};
    const promises = Array.from(this.checks.keys()).map(async (name) => {
      const result = await this.runCheck(name);
      results[name] = result;
    });

    await Promise.all(promises);

    const overallStatus = Object.values(results).every(r => r.status === 'healthy') 
      ? 'healthy' : 'unhealthy';

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: Date.now() - this.startTime,
      checks: results,
    };
  }

  /**
   * Get last health check results
   */
  getLastResults() {
    const results = {};
    this.lastResults.forEach((result, name) => {
      results[name] = result;
    });

    const overallStatus = Object.values(results).every(r => r.status === 'healthy') 
      ? 'healthy' : 'unhealthy';

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: Date.now() - this.startTime,
      checks: results,
    };
  }

  /**
   * Application health check
   */
  async checkApplication() {
    const uptime = process.uptime();
    const memoryUsage = process.memoryUsage();
    
    return {
      uptime: Math.round(uptime),
      memory: {
        rss: Math.round(memoryUsage.rss / 1024 / 1024),
        heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024),
        external: Math.round(memoryUsage.external / 1024 / 1024),
      },
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    };
  }

  /**
   * Database health check
   */
  async checkDatabase() {
    if (mongoose.connection.readyState !== 1) {
      throw new Error('Database connection is not ready');
    }

    const startTime = performance.now();
    
    // Test database operation
    await mongoose.connection.db.admin().ping();
    
    const responseTime = performance.now() - startTime;

    return {
      connectionState: mongoose.connection.readyState,
      responseTime: Math.round(responseTime),
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      name: mongoose.connection.name,
    };
  }

  /**
   * Memory health check
   */
  async checkMemory() {
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;
    const memoryUsagePercent = (usedMemory / totalMemory) * 100;

    const processMemory = process.memoryUsage();
    const heapUsagePercent = (processMemory.heapUsed / processMemory.heapTotal) * 100;

    // Alert if memory usage is too high
    if (memoryUsagePercent > 90) {
      throw new Error(`System memory usage is critically high: ${memoryUsagePercent.toFixed(2)}%`);
    }

    if (heapUsagePercent > 90) {
      throw new Error(`Heap memory usage is critically high: ${heapUsagePercent.toFixed(2)}%`);
    }

    return {
      system: {
        total: Math.round(totalMemory / 1024 / 1024),
        free: Math.round(freeMemory / 1024 / 1024),
        used: Math.round(usedMemory / 1024 / 1024),
        usagePercent: Math.round(memoryUsagePercent),
      },
      process: {
        rss: Math.round(processMemory.rss / 1024 / 1024),
        heapUsed: Math.round(processMemory.heapUsed / 1024 / 1024),
        heapTotal: Math.round(processMemory.heapTotal / 1024 / 1024),
        heapUsagePercent: Math.round(heapUsagePercent),
      },
    };
  }

  /**
   * Disk space health check
   */
  async checkDisk() {
    try {
      const stats = fs.statSync('.');
      
      // This is a basic check - in production, you might want to use a library
      // like 'check-disk-space' for more accurate disk space monitoring
      return {
        accessible: true,
        path: process.cwd(),
      };
    } catch (error) {
      throw new Error(`Disk access check failed: ${error.message}`);
    }
  }

  /**
   * Dependencies health check
   */
  async checkDependencies() {
    const dependencies = {
      mongoose: mongoose.version,
      node: process.version,
    };

    // Check if critical dependencies are available
    const criticalDeps = ['mongoose'];
    for (const dep of criticalDeps) {
      if (!dependencies[dep]) {
        throw new Error(`Critical dependency '${dep}' is not available`);
      }
    }

    return {
      dependencies,
      criticalDependenciesOk: true,
    };
  }

  /**
   * Start periodic health checks
   */
  startPeriodicChecks(interval = 60000) {
    setInterval(async () => {
      try {
        const results = await this.runAllChecks();
        if (results.status === 'unhealthy') {
          logger.warn('Health check failed', results);
        } else {
          logger.debug('Health check passed', { status: results.status });
        }
      } catch (error) {
        logger.error('Periodic health check error', { error: error.message });
      }
    }, interval);

    logger.info(`Started periodic health checks (interval: ${interval}ms)`);
  }
}

// Create default health checker instance
const healthChecker = new HealthChecker();

export default healthChecker;
export { HealthChecker };