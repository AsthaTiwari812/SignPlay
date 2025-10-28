import { progressAPI, statisticsAPI } from './api'
import { ErrorHandler } from './errorHandler'

/**
 * Progress Data Synchronization Utility
 * Handles synchronization of game progress data with backend
 */
class ProgressSync {
  constructor() {
    this.syncQueue = []
    this.isSyncing = false
    this.lastSyncTime = null
    this.syncInterval = null
  }

  /**
   * Initialize progress synchronization
   * @param {number} intervalMs - Sync interval in milliseconds (default: 30 seconds)
   */
  initialize(intervalMs = 30000) {
    // Start periodic sync
    this.syncInterval = setInterval(() => {
      this.syncPendingData()
    }, intervalMs)

    // Sync on page visibility change
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          this.syncPendingData()
        }
      })
    }

    // Sync on window beforeunload
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.syncPendingData(true) // Force sync
      })
    }
  }

  /**
   * Queue session data for synchronization
   * @param {Object} sessionData - Session data to sync
   */
  queueSessionData(sessionData) {
    const syncItem = {
      type: 'session',
      data: sessionData,
      timestamp: Date.now(),
      attempts: 0,
      maxAttempts: 3
    }

    this.syncQueue.push(syncItem)
    
    // Try immediate sync if not already syncing
    if (!this.isSyncing) {
      this.syncPendingData()
    }
  }

  /**
   * Queue game result for synchronization
   * @param {Object} resultData - Game result data to sync
   */
  queueGameResult(resultData) {
    const syncItem = {
      type: 'result',
      data: resultData,
      timestamp: Date.now(),
      attempts: 0,
      maxAttempts: 3
    }

    this.syncQueue.push(syncItem)
    
    // Try immediate sync if not already syncing
    if (!this.isSyncing) {
      this.syncPendingData()
    }
  }

  /**
   * Sync all pending data to backend
   * @param {boolean} force - Force sync even if already syncing
   */
  async syncPendingData(force = false) {
    if (this.isSyncing && !force) {
      return
    }

    if (this.syncQueue.length === 0) {
      return
    }

    this.isSyncing = true

    try {
      const itemsToSync = [...this.syncQueue]
      const successfulSyncs = []

      for (const item of itemsToSync) {
        try {
          await this.syncItem(item)
          successfulSyncs.push(item)
        } catch (error) {
          item.attempts++
          const handled = ErrorHandler.handle(error, 'syncItem')
          console.warn(`Failed to sync ${item.type} (attempt ${item.attempts}/${item.maxAttempts}):`, handled.message)

          // Remove item if max attempts reached
          if (item.attempts >= item.maxAttempts) {
            console.error(`Max sync attempts reached for ${item.type}, removing from queue`)
            successfulSyncs.push(item) // Remove from queue
          }
        }
      }

      // Remove successfully synced items from queue
      this.syncQueue = this.syncQueue.filter(item => !successfulSyncs.includes(item))
      
      if (successfulSyncs.length > 0) {
        this.lastSyncTime = Date.now()
      }

    } catch (error) {
      const handled = ErrorHandler.handle(error, 'syncPendingData')
      console.error('Error during progress sync:', handled.message)
    } finally {
      this.isSyncing = false
    }
  }

  /**
   * Sync individual item to backend
   * @param {Object} item - Item to sync
   */
  async syncItem(item) {
    switch (item.type) {
      case 'session':
        await this.syncSessionData(item.data)
        break
      case 'result':
        await this.syncResultData(item.data)
        break
      default:
        throw new Error(`Unknown sync item type: ${item.type}`)
    }
  }

  /**
   * Sync session data to backend
   * @param {Object} sessionData - Session data
   */
  async syncSessionData(sessionData) {
    // This would typically update session metrics
    // For now, we'll just log it as the session endpoints handle this
    console.log('Syncing session data:', sessionData.sessionId)
  }

  /**
   * Sync result data to backend
   * @param {Object} resultData - Result data
   */
  async syncResultData(resultData) {
    // This would typically save individual results
    // For now, we'll just log it as the result endpoints handle this
    console.log('Syncing result data:', resultData.challengeId)
  }

  /**
   * Get current progress data from backend
   * @param {string} timeRange - Time range for progress data
   * @returns {Promise<Object>} Progress data
   */
  async getProgressData(timeRange = '30') {
    try {
      return await progressAPI.getProgress(timeRange)
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'getProgressData')
      console.error('Failed to get progress data:', handled.message)
      throw error
    }
  }

  /**
   * Get comprehensive statistics from backend
   * @returns {Promise<Object>} Statistics data
   */
  async getStatisticsData() {
    try {
      return await statisticsAPI.getStatistics()
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'getStatisticsData')
      console.error('Failed to get statistics data:', handled.message)
      throw error
    }
  }

  /**
   * Get achievement data from backend
   * @returns {Promise<Object>} Achievement data
   */
  async getAchievementData() {
    try {
      return await statisticsAPI.getAchievements()
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'getAchievementData')
      console.error('Failed to get achievement data:', handled.message)
      throw error
    }
  }

  /**
   * Get performance trends from backend
   * @param {number} days - Number of days to get trends for
   * @returns {Promise<Object>} Trends data
   */
  async getTrendsData(days = 30) {
    try {
      return await statisticsAPI.getTrends(days)
    } catch (error) {
      const handled = ErrorHandler.handle(error, 'getTrendsData')
      console.error('Failed to get trends data:', handled.message)
      throw error
    }
  }

  /**
   * Force immediate sync of all pending data
   * @returns {Promise<void>}
   */
  async forceSyncAll() {
    await this.syncPendingData(true)
  }

  /**
   * Get sync status information
   * @returns {Object} Sync status
   */
  getSyncStatus() {
    return {
      isSyncing: this.isSyncing,
      queueLength: this.syncQueue.length,
      lastSyncTime: this.lastSyncTime,
      pendingItems: this.syncQueue.map(item => ({
        type: item.type,
        timestamp: item.timestamp,
        attempts: item.attempts
      }))
    }
  }

  /**
   * Clear sync queue (use with caution)
   */
  clearQueue() {
    this.syncQueue = []
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval)
      this.syncInterval = null
    }

    // Force final sync
    this.syncPendingData(true)
  }
}

// Create singleton instance
const progressSync = new ProgressSync()

export default progressSync