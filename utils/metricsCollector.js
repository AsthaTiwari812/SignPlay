/**
 * Metrics Collector
 * Collects and exposes application metrics in Prometheus format
 */

import performanceMonitor from './performanceMonitor.js';
import analytics from './analytics.js';
import healthChecker from './healthCheck.js';

class MetricsCollector {
  constructor() {
    this.metrics = new Map();
    this.startTime = Date.now();
  }

  /**
   * Collect all application metrics
   */
  collectMetrics() {
    const metrics = [];
    
    // Add application info
    metrics.push(this.createMetric(
      'signplay_info',
      'gauge',
      'Application information',
      1,
      {
        version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
        node_version: process.version,
        environment: process.env.NODE_ENV || 'development',
      }
    ));

    // Add uptime
    const uptime = (Date.now() - this.startTime) / 1000;
    metrics.push(this.createMetric(
      'signplay_uptime_seconds',
      'gauge',
      'Application uptime in seconds',
      uptime
    ));

    // Add performance metrics
    const perfSummary = performanceMonitor.getSummary();
    
    // API metrics
    Object.entries(perfSummary.counters).forEach(([name, value]) => {
      if (name.startsWith('api.')) {
        const metricName = `signplay_${name.replace(/\./g, '_')}_total`;
        metrics.push(this.createMetric(
          metricName,
          'counter',
          `Total ${name}`,
          value
        ));
      }
    });

    // System metrics
    Object.entries(perfSummary.gauges).forEach(([name, value]) => {
      if (name.startsWith('system.')) {
        const metricName = `signplay_${name.replace(/\./g, '_')}`;
        metrics.push(this.createMetric(
          metricName,
          'gauge',
          `System ${name}`,
          value
        ));
      }
    });

    // Analytics metrics
    const analyticsSummary = analytics.getSummary();
    
    metrics.push(this.createMetric(
      'signplay_active_sessions',
      'gauge',
      'Number of active user sessions',
      analyticsSummary.activeSessions
    ));

    metrics.push(this.createMetric(
      'signplay_queued_events',
      'gauge',
      'Number of queued analytics events',
      analyticsSummary.queuedEvents
    ));

    Object.entries(analyticsSummary.metrics).forEach(([name, value]) => {
      if (typeof value === 'number') {
        const metricName = `signplay_${name.replace(/([A-Z])/g, '_$1').toLowerCase()}_total`;
        metrics.push(this.createMetric(
          metricName,
          'counter',
          `Total ${name}`,
          value
        ));
      }
    });

    // Health check metrics
    const healthResults = healthChecker.getLastResults();
    
    metrics.push(this.createMetric(
      'signplay_health_status',
      'gauge',
      'Overall health status (1 = healthy, 0 = unhealthy)',
      healthResults.status === 'healthy' ? 1 : 0
    ));

    Object.entries(healthResults.checks || {}).forEach(([name, check]) => {
      const metricName = `signplay_health_${name.replace(/\./g, '_')}_status`;
      metrics.push(this.createMetric(
        metricName,
        'gauge',
        `Health check status for ${name}`,
        check.status === 'healthy' ? 1 : 0
      ));

      if (check.duration) {
        const durationMetricName = `signplay_health_${name.replace(/\./g, '_')}_duration_ms`;
        metrics.push(this.createMetric(
          durationMetricName,
          'gauge',
          `Health check duration for ${name} in milliseconds`,
          check.duration
        ));
      }
    });

    // Node.js process metrics
    const memoryUsage = process.memoryUsage();
    
    metrics.push(this.createMetric(
      'nodejs_memory_rss_bytes',
      'gauge',
      'Resident Set Size memory usage',
      memoryUsage.rss
    ));

    metrics.push(this.createMetric(
      'nodejs_memory_heap_used_bytes',
      'gauge',
      'Heap memory used',
      memoryUsage.heapUsed
    ));

    metrics.push(this.createMetric(
      'nodejs_memory_heap_total_bytes',
      'gauge',
      'Total heap memory',
      memoryUsage.heapTotal
    ));

    metrics.push(this.createMetric(
      'nodejs_memory_external_bytes',
      'gauge',
      'External memory usage',
      memoryUsage.external
    ));

    // Event loop lag
    const start = process.hrtime.bigint();
    setImmediate(() => {
      const lag = Number(process.hrtime.bigint() - start) / 1000000; // Convert to milliseconds
      this.metrics.set('nodejs_eventloop_lag_ms', lag);
    });

    if (this.metrics.has('nodejs_eventloop_lag_ms')) {
      metrics.push(this.createMetric(
        'nodejs_eventloop_lag_ms',
        'gauge',
        'Event loop lag in milliseconds',
        this.metrics.get('nodejs_eventloop_lag_ms')
      ));
    }

    return metrics;
  }

  /**
   * Create a metric object
   */
  createMetric(name, type, help, value, labels = {}) {
    return {
      name,
      type,
      help,
      value,
      labels,
      timestamp: Date.now(),
    };
  }

  /**
   * Format metrics for Prometheus
   */
  formatPrometheusMetrics() {
    const metrics = this.collectMetrics();
    const output = [];

    metrics.forEach(metric => {
      // Add help comment
      output.push(`# HELP ${metric.name} ${metric.help}`);
      
      // Add type comment
      output.push(`# TYPE ${metric.name} ${metric.type}`);
      
      // Add metric line
      let metricLine = metric.name;
      
      if (Object.keys(metric.labels).length > 0) {
        const labelPairs = Object.entries(metric.labels)
          .map(([key, value]) => `${key}="${value}"`)
          .join(',');
        metricLine += `{${labelPairs}}`;
      }
      
      metricLine += ` ${metric.value}`;
      
      if (metric.timestamp) {
        metricLine += ` ${metric.timestamp}`;
      }
      
      output.push(metricLine);
      output.push(''); // Empty line between metrics
    });

    return output.join('\n');
  }

  /**
   * Format metrics as JSON
   */
  formatJsonMetrics() {
    const metrics = this.collectMetrics();
    
    return {
      timestamp: new Date().toISOString(),
      metrics: metrics.reduce((acc, metric) => {
        acc[metric.name] = {
          type: metric.type,
          help: metric.help,
          value: metric.value,
          labels: metric.labels,
        };
        return acc;
      }, {}),
    };
  }

  /**
   * Get metrics summary
   */
  getSummary() {
    const metrics = this.collectMetrics();
    
    const summary = {
      totalMetrics: metrics.length,
      metricTypes: {},
      timestamp: new Date().toISOString(),
    };

    metrics.forEach(metric => {
      summary.metricTypes[metric.type] = (summary.metricTypes[metric.type] || 0) + 1;
    });

    return summary;
  }
}

// Create default metrics collector instance
const metricsCollector = new MetricsCollector();

export default metricsCollector;
export { MetricsCollector };