#!/usr/bin/env node

/**
 * Unified Build Script for SignPlay
 * This script builds both frontend and backend for production deployment
 */

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

console.log('🏗️  Starting unified build process for SignPlay...')

// Helper function to run commands
const runCommand = (command, cwd = process.cwd()) => {
  try {
    console.log(`📦 Running: ${command}`)
    execSync(command, { 
      stdio: 'inherit', 
      cwd,
      env: { ...process.env, NODE_ENV: 'production' }
    })
  } catch (error) {
    console.error(`❌ Build failed: ${command}`)
    console.error('Please check the error above and try again.')
    return false
  }
  return true
}

// Check Node.js version
const nodeVersion = process.version
const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0])
if (majorVersion < 16) {
  console.error('❌ Node.js version 16 or higher is required')
  process.exit(1)
}
console.log(`✅ Node.js version: ${nodeVersion}`)

// Clean previous builds
console.log('🧹 Cleaning previous builds...')
if (!runCommand('npm run clean:full')) {
  process.exit(1)
}

// Install dependencies
console.log('📥 Installing production dependencies...')
if (!runCommand('npm ci --only=production --legacy-peer-deps')) {
  console.log('⚠️  npm ci failed, trying npm install...')
  if (!runCommand('npm install --production --legacy-peer-deps')) {
    console.log('⚠️  Trying with force flag...')
    if (!runCommand('npm install --production --force')) {
      process.exit(1)
    }
  }
}

// Install backend dependencies
console.log('📥 Installing backend dependencies...')
if (!runCommand('npm ci --only=production --legacy-peer-deps', path.join(__dirname, '..', 'backend'))) {
  console.log('⚠️  Backend npm ci failed, trying npm install...')
  if (!runCommand('npm install --production --legacy-peer-deps', path.join(__dirname, '..', 'backend'))) {
    console.log('⚠️  Trying with force flag...')
    if (!runCommand('npm install --production --force', path.join(__dirname, '..', 'backend'))) {
      process.exit(1)
    }
  }
}

// Build frontend
console.log('🏗️  Building frontend...')
if (!runCommand('npm run build:frontend')) {
  process.exit(1)
}

// Build backend (if needed)
console.log('🏗️  Building backend...')
if (!runCommand('npm run build:backend')) {
  process.exit(1)
}

// Create production environment file if it doesn't exist
console.log('📋 Setting up production environment...')
const prodEnvPath = path.join(__dirname, '..', '.env.production')
const localEnvPath = path.join(__dirname, '..', '.env.local')

if (fs.existsSync(prodEnvPath) && !fs.existsSync(localEnvPath)) {
  fs.copyFileSync(prodEnvPath, localEnvPath)
  console.log('✅ Created .env.local from .env.production')
}

// Create necessary directories for production
console.log('📁 Creating production directories...')
const directories = [
  'uploads',
  'logs',
  'backend/uploads',
  'backend/logs',
  'out'
]

directories.forEach(dir => {
  const dirPath = path.join(__dirname, '..', dir)
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true })
    console.log(`✅ Created directory: ${dir}`)
  }
})

// Validate build output
console.log('🔍 Validating build output...')
const buildPaths = [
  path.join(__dirname, '..', '.next'),
  path.join(__dirname, '..', 'backend', 'server.js')
]

let buildValid = true
buildPaths.forEach(buildPath => {
  if (!fs.existsSync(buildPath)) {
    console.error(`❌ Build output missing: ${buildPath}`)
    buildValid = false
  }
})

if (!buildValid) {
  console.error('❌ Build validation failed')
  process.exit(1)
}

console.log('🎉 Unified build completed successfully!')
console.log(`
📊 Build Summary:
- Frontend: ✅ Built (.next directory)
- Backend: ✅ Built (server.js ready)
- Dependencies: ✅ Installed
- Directories: ✅ Created
- Environment: ✅ Configured

🚀 Deployment ready!
- Frontend build: .next/
- Backend files: backend/
- Static assets: public/

📚 Next steps:
1. Deploy to your hosting platform
2. Set production environment variables
3. Start with: npm run start:full
`)

process.exit(0)