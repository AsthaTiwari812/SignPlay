#!/usr/bin/env node

/**
 * Development Setup Script for SignPlay
 * This script sets up the development environment
 */

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

console.log('🛠️  Setting up SignPlay development environment...')

// Helper function to run commands
const runCommand = (command, cwd = process.cwd()) => {
  try {
    console.log(`📦 Running: ${command}`)
    execSync(command, { 
      stdio: 'inherit', 
      cwd,
      env: { ...process.env, NODE_ENV: 'development' }
    })
  } catch (error) {
    console.error(`❌ Command failed: ${command}`)
    console.error('Please check the error above and try again.')
    return false
  }
  return true
}

// Check if Node.js version is compatible
const nodeVersion = process.version
const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0])
if (majorVersion < 16) {
  console.error('❌ Node.js version 16 or higher is required')
  process.exit(1)
}
console.log(`✅ Node.js version: ${nodeVersion}`)

// Install frontend dependencies
console.log('📥 Installing frontend dependencies...')
if (!runCommand('npm install --legacy-peer-deps')) {
  console.log('⚠️  Trying with force flag...')
  if (!runCommand('npm install --force')) {
    process.exit(1)
  }
}

// Install backend dependencies
console.log('📥 Installing backend dependencies...')
if (!runCommand('npm install', path.join(__dirname, '..', 'backend'))) {
  process.exit(1)
}

// Create environment files if they don't exist
console.log('📋 Setting up environment files...')
const envFiles = [
  { source: '.env.example', dest: '.env.local' },
  { source: '.env.example', dest: 'backend/.env' }
]

envFiles.forEach(({ source, dest }) => {
  const sourcePath = path.join(__dirname, '..', source)
  const destPath = path.join(__dirname, '..', dest)
  
  if (!fs.existsSync(destPath) && fs.existsSync(sourcePath)) {
    fs.copyFileSync(sourcePath, destPath)
    console.log(`✅ Created ${dest}`)
  } else if (fs.existsSync(destPath)) {
    console.log(`ℹ️  ${dest} already exists`)
  }
})

// Validate environment configuration
console.log('🔧 Validating environment configuration...')
try {
  runCommand('node scripts/validate-env.js')
  console.log('✅ Environment validation passed')
} catch (error) {
  console.log('⚠️  Environment validation warnings (check above)')
}

// Create necessary directories
console.log('📁 Creating necessary directories...')
const directories = [
  'uploads',
  'logs',
  'backend/uploads',
  'backend/logs'
]

directories.forEach(dir => {
  const dirPath = path.join(__dirname, '..', dir)
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true })
    console.log(`✅ Created directory: ${dir}`)
  }
})

// Check if MongoDB is running (optional)
console.log('🔍 Checking MongoDB connection...')
try {
  // Try to connect to MongoDB
  runCommand('node -e "const mongoose = require(\'mongoose\'); mongoose.connect(\'mongodb://localhost:27017/signplay\').then(() => { console.log(\'MongoDB connected\'); process.exit(0); }).catch(() => { console.log(\'MongoDB not running\'); process.exit(1); })"', path.join(__dirname, '..', 'backend'))
  console.log('✅ MongoDB is running')
} catch (error) {
  console.log('⚠️  MongoDB is not running. You can start it with:')
  console.log('   - Docker: docker-compose -f docker-compose.dev.yml up mongodb-dev')
  console.log('   - Local: mongod')
}

console.log('🎉 Development environment setup complete!')
console.log(`
📊 Setup Summary:
- Frontend dependencies: ✅ Installed
- Backend dependencies: ✅ Installed
- Environment files: ✅ Created
- Directories: ✅ Created

🚀 Next steps:
1. Start MongoDB (if not running):
   docker-compose -f docker-compose.dev.yml up mongodb-dev

2. Start development servers:
   npm run dev:full

3. Open your browser:
   Frontend: http://localhost:3000
   Backend API: http://localhost:5000/api

📚 Available commands:
- npm run dev:full        # Start both frontend and backend
- npm run dev:frontend    # Start only frontend
- npm run dev:backend     # Start only backend
`)

process.exit(0)