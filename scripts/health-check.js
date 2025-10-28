#!/usr/bin/env node

/**
 * Health Check Script
 * Standalone script to check application health
 */

import http from 'http';
import https from 'https';
import { URL } from 'url';

const DEFAULT_TIMEOUT = 10000;
const DEFAULT_ENDPOINTS = [
  'http://localhost:3000/api/health',
  'http://localhost:5000/api/health',
];

/**
 * Make HTTP request with timeout
 */
function makeRequest(url, timeout = DEFAULT_TIMEOUT) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const client = urlObj.protocol === 'https:' ? https : http;
    
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: 'GET',
      timeout,
    };

    const req = client.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve({
            statusCode: res.statusCode,
            data: jsonData,
            headers: res.headers,
          });
        } catch (error) {
          resolve({
            statusCode: res.statusCode,
            data: data,
            headers: res.headers,
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Request timeout after ${timeout}ms`));
    });

    req.end();
  });
}

/**
 * Check single endpoint
 */
async function checkEndpoint(url) {
  const startTime = Date.now();
  
  try {
    const response = await makeRequest(url);
    const responseTime = Date.now() - startTime;
    
    const isHealthy = response.statusCode === 200;
    
    return {
      url,
      status: isHealthy ? 'healthy' : 'unhealthy',
      statusCode: response.statusCode,
      responseTime,
      data: response.data,
      error: null,
    };
  } catch (error) {
    const responseTime = Date.now() - startTime;
    
    return {
      url,
      status: 'unhealthy',
      statusCode: null,
      responseTime,
      data: null,
      error: error.message,
    };
  }
}

/**
 * Check multiple endpoints
 */
async function checkEndpoints(endpoints) {
  const results = await Promise.all(
    endpoints.map(endpoint => checkEndpoint(endpoint))
  );
  
  const healthyCount = results.filter(r => r.status === 'healthy').length;
  const overallStatus = healthyCount === results.length ? 'healthy' : 'unhealthy';
  
  return {
    overall: overallStatus,
    timestamp: new Date().toISOString(),
    results,
    summary: {
      total: results.length,
      healthy: healthyCount,
      unhealthy: results.length - healthyCount,
    },
  };
}

/**
 * Format results for console output
 */
function formatResults(results) {
  console.log('\n🏥 Health Check Results');
  console.log('='.repeat(50));
  
  console.log(`Overall Status: ${results.overall === 'healthy' ? '✅ HEALTHY' : '❌ UNHEALTHY'}`);
  console.log(`Timestamp: ${results.timestamp}`);
  console.log(`Summary: ${results.summary.healthy}/${results.summary.total} endpoints healthy\n`);
  
  results.results.forEach((result, index) => {
    const status = result.status === 'healthy' ? '✅' : '❌';
    console.log(`${index + 1}. ${status} ${result.url}`);
    console.log(`   Status Code: ${result.statusCode || 'N/A'}`);
    console.log(`   Response Time: ${result.responseTime}ms`);
    
    if (result.error) {
      console.log(`   Error: ${result.error}`);
    } else if (result.data && typeof result.data === 'object') {
      if (result.data.status) {
        console.log(`   Service Status: ${result.data.status}`);
      }
      if (result.data.uptime) {
        console.log(`   Uptime: ${result.data.uptime}ms`);
      }
    }
    console.log('');
  });
}

/**
 * Main function
 */
async function main() {
  const args = process.argv.slice(2);
  let endpoints = DEFAULT_ENDPOINTS;
  
  // Parse command line arguments
  if (args.length > 0) {
    if (args[0] === '--help' || args[0] === '-h') {
      console.log('Usage: node health-check.js [endpoint1] [endpoint2] ...');
      console.log('');
      console.log('Examples:');
      console.log('  node health-check.js');
      console.log('  node health-check.js http://localhost:3000/api/health');
      console.log('  node health-check.js http://localhost:3000/api/health http://localhost:5000/api/health');
      process.exit(0);
    }
    
    endpoints = args;
  }
  
  console.log('🔍 Starting health check...');
  console.log(`Checking ${endpoints.length} endpoint(s):`);
  endpoints.forEach((endpoint, index) => {
    console.log(`  ${index + 1}. ${endpoint}`);
  });
  
  try {
    const results = await checkEndpoints(endpoints);
    formatResults(results);
    
    // Exit with appropriate code
    process.exit(results.overall === 'healthy' ? 0 : 1);
  } catch (error) {
    console.error('❌ Health check failed:', error.message);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { checkEndpoint, checkEndpoints };