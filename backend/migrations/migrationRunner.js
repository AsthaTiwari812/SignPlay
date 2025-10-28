import mongoose from "mongoose"
import fs from "fs/promises"
import path from "path"
import { fileURLToPath } from "url"
import databaseManager from "../config/database.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * Migration Runner - Handles database schema migrations
 */
class MigrationRunner {
  constructor() {
    this.migrationsPath = path.join(__dirname, 'scripts')
    this.migrationCollection = 'migrations'
  }

  /**
   * Initialize migration tracking collection
   */
  async initializeMigrationTracking() {
    const db = mongoose.connection.db
    const collections = await db.listCollections({ name: this.migrationCollection }).toArray()
    
    if (collections.length === 0) {
      await db.createCollection(this.migrationCollection)
      console.log('✅ Migration tracking collection created')
    }
  }

  /**
   * Get list of available migration files
   */
  async getAvailableMigrations() {
    try {
      const files = await fs.readdir(this.migrationsPath)
      return files
        .filter(file => file.endsWith('.js') && file.match(/^\d{4}-\d{2}-\d{2}-\d{6}/))
        .sort()
    } catch (error) {
      console.warn('No migration scripts directory found')
      return []
    }
  }

  /**
   * Get list of completed migrations
   */
  async getCompletedMigrations() {
    const db = mongoose.connection.db
    const migrations = await db.collection(this.migrationCollection)
      .find({}, { projection: { filename: 1 } })
      .toArray()
    
    return migrations.map(m => m.filename)
  }

  /**
   * Get pending migrations
   */
  async getPendingMigrations() {
    const available = await this.getAvailableMigrations()
    const completed = await this.getCompletedMigrations()
    
    return available.filter(migration => !completed.includes(migration))
  }

  /**
   * Run a single migration
   */
  async runMigration(filename) {
    const migrationPath = path.join(this.migrationsPath, filename)
    
    try {
      console.log(`🔄 Running migration: ${filename}`)
      
      // Dynamic import of the migration module
      const migration = await import(migrationPath)
      
      if (typeof migration.up !== 'function') {
        throw new Error(`Migration ${filename} does not export an 'up' function`)
      }

      // Start transaction for migration
      const session = await mongoose.startSession()
      
      try {
        await session.withTransaction(async () => {
          // Run the migration
          await migration.up(mongoose.connection.db, session)
          
          // Record successful migration
          await mongoose.connection.db.collection(this.migrationCollection).insertOne({
            filename,
            executedAt: new Date(),
            version: migration.version || '1.0.0',
            description: migration.description || 'No description provided'
          }, { session })
        })
        
        console.log(`✅ Migration completed: ${filename}`)
        return true
      } catch (error) {
        console.error(`❌ Migration failed: ${filename}`, error)
        throw error
      } finally {
        await session.endSession()
      }
    } catch (error) {
      console.error(`💥 Error loading migration ${filename}:`, error)
      throw error
    }
  }

  /**
   * Run all pending migrations
   */
  async runPendingMigrations() {
    await this.initializeMigrationTracking()
    
    const pending = await this.getPendingMigrations()
    
    if (pending.length === 0) {
      console.log('✅ No pending migrations')
      return
    }

    console.log(`🔄 Found ${pending.length} pending migrations`)
    
    for (const migration of pending) {
      await this.runMigration(migration)
    }
    
    console.log('🎉 All migrations completed successfully')
  }

  /**
   * Rollback a migration
   */
  async rollbackMigration(filename) {
    const migrationPath = path.join(this.migrationsPath, filename)
    
    try {
      console.log(`🔄 Rolling back migration: ${filename}`)
      
      const migration = await import(migrationPath)
      
      if (typeof migration.down !== 'function') {
        throw new Error(`Migration ${filename} does not export a 'down' function`)
      }

      const session = await mongoose.startSession()
      
      try {
        await session.withTransaction(async () => {
          // Run the rollback
          await migration.down(mongoose.connection.db, session)
          
          // Remove migration record
          await mongoose.connection.db.collection(this.migrationCollection).deleteOne({
            filename
          }, { session })
        })
        
        console.log(`✅ Migration rolled back: ${filename}`)
        return true
      } catch (error) {
        console.error(`❌ Rollback failed: ${filename}`, error)
        throw error
      } finally {
        await session.endSession()
      }
    } catch (error) {
      console.error(`💥 Error loading migration for rollback ${filename}:`, error)
      throw error
    }
  }

  /**
   * Get migration status
   */
  async getMigrationStatus() {
    const available = await this.getAvailableMigrations()
    const completed = await this.getCompletedMigrations()
    const pending = await this.getPendingMigrations()
    
    return {
      total: available.length,
      completed: completed.length,
      pending: pending.length,
      availableMigrations: available,
      completedMigrations: completed,
      pendingMigrations: pending
    }
  }

  /**
   * Create a new migration file template
   */
  async createMigration(name, description = '') {
    const timestamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-')
    const filename = `${timestamp}-${name.replace(/\s+/g, '-').toLowerCase()}.js`
    const filepath = path.join(this.migrationsPath, filename)
    
    const template = `/**
 * Migration: ${name}
 * Description: ${description}
 * Created: ${new Date().toISOString()}
 */

export const version = '1.0.0'
export const description = '${description || name}'

/**
 * Run the migration
 * @param {Object} db - MongoDB database instance
 * @param {Object} session - MongoDB session for transactions
 */
export async function up(db, session) {
  console.log('Running migration: ${name}')
  
  // Add your migration logic here
  // Example:
  // await db.collection('users').updateMany(
  //   {},
  //   { $set: { newField: 'defaultValue' } },
  //   { session }
  // )
  
  console.log('Migration completed: ${name}')
}

/**
 * Rollback the migration
 * @param {Object} db - MongoDB database instance
 * @param {Object} session - MongoDB session for transactions
 */
export async function down(db, session) {
  console.log('Rolling back migration: ${name}')
  
  // Add your rollback logic here
  // Example:
  // await db.collection('users').updateMany(
  //   {},
  //   { $unset: { newField: '' } },
  //   { session }
  // )
  
  console.log('Migration rollback completed: ${name}')
}
`

    try {
      // Ensure migrations directory exists
      await fs.mkdir(this.migrationsPath, { recursive: true })
      
      // Write migration file
      await fs.writeFile(filepath, template)
      
      console.log(`✅ Migration created: ${filename}`)
      return filename
    } catch (error) {
      console.error('❌ Failed to create migration:', error)
      throw error
    }
  }
}

// CLI interface for migration runner
if (import.meta.url === `file://${process.argv[1]}`) {
  const command = process.argv[2]
  const migrationRunner = new MigrationRunner()
  
  // Connect to database
  await databaseManager.connect()
  
  try {
    switch (command) {
      case 'run':
        await migrationRunner.runPendingMigrations()
        break
        
      case 'status':
        const status = await migrationRunner.getMigrationStatus()
        console.log('📊 Migration Status:')
        console.log(`   Total: ${status.total}`)
        console.log(`   Completed: ${status.completed}`)
        console.log(`   Pending: ${status.pending}`)
        if (status.pendingMigrations.length > 0) {
          console.log('   Pending migrations:')
          status.pendingMigrations.forEach(m => console.log(`     - ${m}`))
        }
        break
        
      case 'create':
        const name = process.argv[3]
        const description = process.argv[4] || ''
        if (!name) {
          console.error('❌ Migration name is required')
          process.exit(1)
        }
        await migrationRunner.createMigration(name, description)
        break
        
      case 'rollback':
        const filename = process.argv[3]
        if (!filename) {
          console.error('❌ Migration filename is required')
          process.exit(1)
        }
        await migrationRunner.rollbackMigration(filename)
        break
        
      default:
        console.log('Usage:')
        console.log('  node migrationRunner.js run              - Run all pending migrations')
        console.log('  node migrationRunner.js status           - Show migration status')
        console.log('  node migrationRunner.js create <name>    - Create new migration')
        console.log('  node migrationRunner.js rollback <file>  - Rollback specific migration')
    }
  } catch (error) {
    console.error('💥 Migration command failed:', error)
    process.exit(1)
  } finally {
    await databaseManager.disconnect()
  }
}

export default MigrationRunner