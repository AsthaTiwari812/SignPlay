import fs from "fs/promises"
import path from "path"
import { fileURLToPath } from "url"
import mongoose from "mongoose"
import databaseManager from "../config/database.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * Database Backup and Restore Utility
 */
class BackupRestore {
  constructor() {
    this.backupDir = path.join(__dirname, '..', 'backups')
    this.collections = ['users', 'gesturesamples', 'sessions', 'gameresults', 'migrations']
  }

  /**
   * Ensure backup directory exists
   */
  async ensureBackupDir() {
    try {
      await fs.mkdir(this.backupDir, { recursive: true })
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error
      }
    }
  }

  /**
   * Generate backup filename with timestamp
   */
  generateBackupFilename(prefix = 'backup') {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').split('.')[0]
    return `${prefix}_${timestamp}.json`
  }

  /**
   * Create full database backup
   */
  async createBackup(filename = null) {
    console.log('📦 Creating database backup...')
    
    try {
      await this.ensureBackupDir()
      
      const backupFilename = filename || this.generateBackupFilename()
      const backupPath = path.join(this.backupDir, backupFilename)
      
      const backup = {
        metadata: {
          created: new Date().toISOString(),
          database: mongoose.connection.name,
          version: process.env.API_VERSION || '1.0.0',
          collections: this.collections
        },
        data: {}
      }

      // Backup each collection
      for (const collectionName of this.collections) {
        console.log(`   📋 Backing up collection: ${collectionName}`)
        
        try {
          const collection = mongoose.connection.db.collection(collectionName)
          const documents = await collection.find({}).toArray()
          
          backup.data[collectionName] = documents
          console.log(`   ✅ Backed up ${documents.length} documents from ${collectionName}`)
        } catch (error) {
          console.warn(`   ⚠️  Collection ${collectionName} not found or empty`)
          backup.data[collectionName] = []
        }
      }

      // Write backup file
      await fs.writeFile(backupPath, JSON.stringify(backup, null, 2))
      
      const stats = await fs.stat(backupPath)
      const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2)
      
      console.log(`✅ Backup created successfully: ${backupFilename}`)
      console.log(`   📁 Location: ${backupPath}`)
      console.log(`   📊 Size: ${fileSizeMB} MB`)
      
      return {
        filename: backupFilename,
        path: backupPath,
        size: stats.size,
        collections: Object.keys(backup.data).length,
        totalDocuments: Object.values(backup.data).reduce((sum, docs) => sum + docs.length, 0)
      }
    } catch (error) {
      console.error('❌ Backup creation failed:', error)
      throw error
    }
  }

  /**
   * Restore database from backup
   */
  async restoreBackup(filename, options = {}) {
    const { 
      clearExisting = false, 
      collections = null,
      dryRun = false 
    } = options
    
    console.log(`📥 Restoring database from backup: ${filename}`)
    
    try {
      const backupPath = path.join(this.backupDir, filename)
      
      // Check if backup file exists
      try {
        await fs.access(backupPath)
      } catch (error) {
        throw new Error(`Backup file not found: ${filename}`)
      }

      // Read backup file
      const backupContent = await fs.readFile(backupPath, 'utf8')
      const backup = JSON.parse(backupContent)
      
      if (!backup.data || !backup.metadata) {
        throw new Error('Invalid backup file format')
      }

      console.log(`   📋 Backup created: ${backup.metadata.created}`)
      console.log(`   🗄️  Database: ${backup.metadata.database}`)
      console.log(`   📊 Collections: ${backup.metadata.collections.join(', ')}`)

      if (dryRun) {
        console.log('🔍 Dry run mode - no changes will be made')
        
        for (const [collectionName, documents] of Object.entries(backup.data)) {
          if (collections && !collections.includes(collectionName)) {
            continue
          }
          console.log(`   Would restore ${documents.length} documents to ${collectionName}`)
        }
        
        return { dryRun: true, collections: Object.keys(backup.data) }
      }

      const session = await mongoose.startSession()
      
      try {
        await session.withTransaction(async () => {
          // Clear existing data if requested
          if (clearExisting) {
            console.log('🧹 Clearing existing data...')
            
            for (const collectionName of this.collections) {
              if (collections && !collections.includes(collectionName)) {
                continue
              }
              
              try {
                await mongoose.connection.db.collection(collectionName).deleteMany({}, { session })
                console.log(`   ✅ Cleared collection: ${collectionName}`)
              } catch (error) {
                console.warn(`   ⚠️  Could not clear collection: ${collectionName}`)
              }
            }
          }

          // Restore data
          const restoredCounts = {}
          
          for (const [collectionName, documents] of Object.entries(backup.data)) {
            if (collections && !collections.includes(collectionName)) {
              continue
            }
            
            if (documents.length === 0) {
              console.log(`   ⚠️  No documents to restore for ${collectionName}`)
              continue
            }

            console.log(`   📥 Restoring ${documents.length} documents to ${collectionName}`)
            
            try {
              // Insert documents in batches to avoid memory issues
              const batchSize = 1000
              let restored = 0
              
              for (let i = 0; i < documents.length; i += batchSize) {
                const batch = documents.slice(i, i + batchSize)
                await mongoose.connection.db.collection(collectionName).insertMany(batch, { 
                  session,
                  ordered: false // Continue on duplicate key errors
                })
                restored += batch.length
              }
              
              restoredCounts[collectionName] = restored
              console.log(`   ✅ Restored ${restored} documents to ${collectionName}`)
            } catch (error) {
              console.error(`   ❌ Error restoring ${collectionName}:`, error.message)
              // Continue with other collections
            }
          }

          console.log('✅ Database restore completed successfully')
          return restoredCounts
        })
      } finally {
        await session.endSession()
      }
    } catch (error) {
      console.error('❌ Database restore failed:', error)
      throw error
    }
  }

  /**
   * List available backups
   */
  async listBackups() {
    try {
      await this.ensureBackupDir()
      
      const files = await fs.readdir(this.backupDir)
      const backupFiles = files.filter(file => file.endsWith('.json'))
      
      const backups = []
      
      for (const filename of backupFiles) {
        const filepath = path.join(this.backupDir, filename)
        const stats = await fs.stat(filepath)
        
        try {
          const content = await fs.readFile(filepath, 'utf8')
          const backup = JSON.parse(content)
          
          backups.push({
            filename,
            size: stats.size,
            created: stats.birthtime,
            modified: stats.mtime,
            metadata: backup.metadata,
            collections: Object.keys(backup.data || {}),
            totalDocuments: backup.data ? 
              Object.values(backup.data).reduce((sum, docs) => sum + docs.length, 0) : 0
          })
        } catch (error) {
          // Invalid backup file
          backups.push({
            filename,
            size: stats.size,
            created: stats.birthtime,
            modified: stats.mtime,
            error: 'Invalid backup file'
          })
        }
      }
      
      return backups.sort((a, b) => new Date(b.created) - new Date(a.created))
    } catch (error) {
      console.error('❌ Error listing backups:', error)
      return []
    }
  }

  /**
   * Delete backup file
   */
  async deleteBackup(filename) {
    try {
      const backupPath = path.join(this.backupDir, filename)
      await fs.unlink(backupPath)
      console.log(`✅ Backup deleted: ${filename}`)
      return true
    } catch (error) {
      console.error(`❌ Error deleting backup ${filename}:`, error)
      throw error
    }
  }

  /**
   * Validate backup file
   */
  async validateBackup(filename) {
    try {
      const backupPath = path.join(this.backupDir, filename)
      const content = await fs.readFile(backupPath, 'utf8')
      const backup = JSON.parse(content)
      
      const validation = {
        valid: true,
        errors: [],
        warnings: [],
        metadata: backup.metadata,
        collections: Object.keys(backup.data || {}),
        totalDocuments: 0
      }

      if (!backup.metadata) {
        validation.errors.push('Missing metadata')
        validation.valid = false
      }

      if (!backup.data) {
        validation.errors.push('Missing data section')
        validation.valid = false
      } else {
        validation.totalDocuments = Object.values(backup.data)
          .reduce((sum, docs) => sum + (Array.isArray(docs) ? docs.length : 0), 0)
      }

      // Check for empty collections
      if (backup.data) {
        for (const [collection, documents] of Object.entries(backup.data)) {
          if (!Array.isArray(documents)) {
            validation.errors.push(`Invalid data format for collection: ${collection}`)
            validation.valid = false
          } else if (documents.length === 0) {
            validation.warnings.push(`Empty collection: ${collection}`)
          }
        }
      }

      return validation
    } catch (error) {
      return {
        valid: false,
        errors: [`Failed to parse backup file: ${error.message}`],
        warnings: []
      }
    }
  }

  /**
   * Create incremental backup (only changed documents)
   */
  async createIncrementalBackup(lastBackupDate, filename = null) {
    console.log(`📦 Creating incremental backup since ${lastBackupDate}...`)
    
    try {
      await this.ensureBackupDir()
      
      const backupFilename = filename || this.generateBackupFilename('incremental')
      const backupPath = path.join(this.backupDir, backupFilename)
      
      const backup = {
        metadata: {
          created: new Date().toISOString(),
          type: 'incremental',
          since: lastBackupDate,
          database: mongoose.connection.name,
          version: process.env.API_VERSION || '1.0.0',
          collections: this.collections
        },
        data: {}
      }

      const sinceDate = new Date(lastBackupDate)

      // Backup only changed documents
      for (const collectionName of this.collections) {
        console.log(`   📋 Checking collection: ${collectionName}`)
        
        try {
          const collection = mongoose.connection.db.collection(collectionName)
          
          // Find documents modified since last backup
          const query = {
            $or: [
              { createdAt: { $gte: sinceDate } },
              { updatedAt: { $gte: sinceDate } }
            ]
          }
          
          const documents = await collection.find(query).toArray()
          
          backup.data[collectionName] = documents
          console.log(`   ✅ Found ${documents.length} changed documents in ${collectionName}`)
        } catch (error) {
          console.warn(`   ⚠️  Collection ${collectionName} not found or error: ${error.message}`)
          backup.data[collectionName] = []
        }
      }

      // Write backup file
      await fs.writeFile(backupPath, JSON.stringify(backup, null, 2))
      
      const stats = await fs.stat(backupPath)
      const fileSizeMB = (stats.size / (1024 * 1024)).toFixed(2)
      
      console.log(`✅ Incremental backup created: ${backupFilename}`)
      console.log(`   📁 Location: ${backupPath}`)
      console.log(`   📊 Size: ${fileSizeMB} MB`)
      
      return {
        filename: backupFilename,
        path: backupPath,
        size: stats.size,
        type: 'incremental',
        since: lastBackupDate,
        collections: Object.keys(backup.data).length,
        totalDocuments: Object.values(backup.data).reduce((sum, docs) => sum + docs.length, 0)
      }
    } catch (error) {
      console.error('❌ Incremental backup creation failed:', error)
      throw error
    }
  }
}

// CLI interface for backup/restore
if (import.meta.url === `file://${process.argv[1]}`) {
  const command = process.argv[2]
  const backupRestore = new BackupRestore()
  
  // Connect to database
  await databaseManager.connect()
  
  try {
    switch (command) {
      case 'backup':
        const filename = process.argv[3]
        await backupRestore.createBackup(filename)
        break
        
      case 'restore':
        const restoreFilename = process.argv[3]
        const clearExisting = process.argv.includes('--clear')
        const dryRun = process.argv.includes('--dry-run')
        
        if (!restoreFilename) {
          console.error('❌ Backup filename is required')
          process.exit(1)
        }
        
        await backupRestore.restoreBackup(restoreFilename, { clearExisting, dryRun })
        break
        
      case 'list':
        const backups = await backupRestore.listBackups()
        console.log('📋 Available backups:')
        backups.forEach(backup => {
          const sizeMB = (backup.size / (1024 * 1024)).toFixed(2)
          console.log(`   ${backup.filename} (${sizeMB} MB, ${backup.totalDocuments || 0} docs, ${backup.created})`)
        })
        break
        
      case 'validate':
        const validateFilename = process.argv[3]
        if (!validateFilename) {
          console.error('❌ Backup filename is required')
          process.exit(1)
        }
        
        const validation = await backupRestore.validateBackup(validateFilename)
        console.log(`📋 Validation result for ${validateFilename}:`)
        console.log(`   Valid: ${validation.valid}`)
        if (validation.errors.length > 0) {
          console.log(`   Errors: ${validation.errors.join(', ')}`)
        }
        if (validation.warnings.length > 0) {
          console.log(`   Warnings: ${validation.warnings.join(', ')}`)
        }
        console.log(`   Collections: ${validation.collections.join(', ')}`)
        console.log(`   Total documents: ${validation.totalDocuments}`)
        break
        
      case 'delete':
        const deleteFilename = process.argv[3]
        if (!deleteFilename) {
          console.error('❌ Backup filename is required')
          process.exit(1)
        }
        await backupRestore.deleteBackup(deleteFilename)
        break
        
      default:
        console.log('Usage:')
        console.log('  node backupRestore.js backup [filename]           - Create backup')
        console.log('  node backupRestore.js restore <filename> [--clear] [--dry-run] - Restore backup')
        console.log('  node backupRestore.js list                        - List backups')
        console.log('  node backupRestore.js validate <filename>         - Validate backup')
        console.log('  node backupRestore.js delete <filename>           - Delete backup')
    }
  } catch (error) {
    console.error('💥 Backup/restore command failed:', error)
    process.exit(1)
  } finally {
    await databaseManager.disconnect()
  }
}

export default BackupRestore