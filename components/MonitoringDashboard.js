/**
 * Monitoring Dashboard Component
 * Displays application health and performance metrics
 */

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Alert, AlertDescription } from './ui/alert';
import { 
  Activity, 
  Users, 
  Zap, 
  Database, 
  AlertTriangle, 
  CheckCircle,
  TrendingUp,
  Server,
  Clock,
  BarChart3
} from 'lucide-react';

const MonitoringDashboard = () => {
  const [healthData, setHealthData] = useState(null);
  const [metricsData, setMetricsData] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [performanceData, setPerformanceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);

  // Fetch monitoring data
  const fetchMonitoringData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [healthRes, metricsRes, analyticsRes, performanceRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/metrics?format=json'),
        fetch('/api/analytics/summary'),
        fetch('/api/performance/summary'),
      ]);

      if (healthRes.ok) {
        setHealthData(await healthRes.json());
      }

      if (metricsRes.ok) {
        setMetricsData(await metricsRes.json());
      }

      if (analyticsRes.ok) {
        setAnalyticsData(await analyticsRes.json());
      }

      if (performanceRes.ok) {
        setPerformanceData(await performanceRes.json());
      }

      setLastUpdate(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMonitoringData();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchMonitoringData, 30000);
    return () => clearInterval(interval);
  }, []);

  const formatUptime = (seconds) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading && !healthData) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Activity className="h-8 w-8 animate-spin mx-auto mb-2" />
          <p>Loading monitoring data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">System Monitoring</h1>
          <p className="text-muted-foreground">
            Application health and performance metrics
          </p>
        </div>
        <div className="flex items-center space-x-2">
          {lastUpdate && (
            <span className="text-sm text-muted-foreground">
              Last updated: {lastUpdate.toLocaleTimeString()}
            </span>
          )}
          <Button onClick={fetchMonitoringData} disabled={loading}>
            {loading ? <Activity className="h-4 w-4 animate-spin" /> : 'Refresh'}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Failed to load monitoring data: {error}
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="health">Health Checks</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* System Status */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">System Status</CardTitle>
                <Server className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="flex items-center space-x-2">
                  {healthData?.status === 'healthy' ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                  )}
                  <Badge variant={healthData?.status === 'healthy' ? 'default' : 'destructive'}>
                    {healthData?.status || 'Unknown'}
                  </Badge>
                </div>
                {healthData?.uptime && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Uptime: {formatUptime(healthData.uptime / 1000)}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Active Users */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {analyticsData?.activeSessions || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  {analyticsData?.metrics?.uniqueUsers || 0} unique users
                </p>
              </CardContent>
            </Card>

            {/* API Requests */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">API Requests</CardTitle>
                <Zap className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {analyticsData?.metrics?.apiCalls || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Total requests
                </p>
              </CardContent>
            </Card>

            {/* Memory Usage */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Memory Usage</CardTitle>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {metricsData?.metrics?.nodejs_memory_heap_used_bytes ? 
                    formatBytes(metricsData.metrics.nodejs_memory_heap_used_bytes.value) : 
                    'N/A'
                  }
                </div>
                <p className="text-xs text-muted-foreground">
                  Heap memory used
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Gesture Captures</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-blue-600">
                  {analyticsData?.metrics?.gestureCaptures || 0}
                </div>
                <p className="text-sm text-muted-foreground">Total captures</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Game Sessions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-green-600">
                  {analyticsData?.metrics?.gameSessions || 0}
                </div>
                <p className="text-sm text-muted-foreground">Total sessions</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Page Views</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600">
                  {analyticsData?.metrics?.pageViews || 0}
                </div>
                <p className="text-sm text-muted-foreground">Total views</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Health Checks Tab */}
        <TabsContent value="health" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {healthData?.checks && Object.entries(healthData.checks).map(([name, check]) => (
              <Card key={name}>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="capitalize">{name.replace(/([A-Z])/g, ' $1')}</span>
                    {check.status === 'healthy' ? (
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-red-500" />
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Badge variant={check.status === 'healthy' ? 'default' : 'destructive'}>
                    {check.status}
                  </Badge>
                  {check.duration && (
                    <p className="text-sm text-muted-foreground mt-2">
                      Response time: {check.duration}ms
                    </p>
                  )}
                  {check.error && (
                    <p className="text-sm text-red-600 mt-2">
                      Error: {check.error}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Response Times</CardTitle>
              </CardHeader>
              <CardContent>
                {performanceData?.averages && Object.entries(performanceData.averages).map(([name, avg]) => (
                  <div key={name} className="flex justify-between items-center py-2">
                    <span className="text-sm">{name.replace(/([A-Z])/g, ' $1')}</span>
                    <span className="font-mono text-sm">{avg.toFixed(2)}ms</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>System Metrics</CardTitle>
              </CardHeader>
              <CardContent>
                {performanceData?.gauges && Object.entries(performanceData.gauges)
                  .filter(([name]) => name.startsWith('system.'))
                  .map(([name, value]) => (
                    <div key={name} className="flex justify-between items-center py-2">
                      <span className="text-sm">{name.replace('system.', '').replace(/([A-Z])/g, ' $1')}</span>
                      <span className="font-mono text-sm">
                        {name.includes('memory') ? formatBytes(value) : value.toFixed(2)}
                      </span>
                    </div>
                  ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Analytics Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Sample Rate:</span>
                    <span>{(analyticsData?.sampleRate * 100 || 0).toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Queued Events:</span>
                    <span>{analyticsData?.queuedEvents || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Active Sessions:</span>
                    <span>{analyticsData?.activeSessions || 0}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>User Metrics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Page Views:</span>
                    <span>{analyticsData?.metrics?.pageViews || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Unique Users:</span>
                    <span>{analyticsData?.metrics?.uniqueUsers || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Errors:</span>
                    <span>{analyticsData?.metrics?.errors || 0}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default MonitoringDashboard;