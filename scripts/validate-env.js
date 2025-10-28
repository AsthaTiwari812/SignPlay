#!/usr/bin/env node

/**
 * Environment Validation Script for SignPlay
 * This script validates that all required environment variables are set
 */

const fs = require('fs')
const path = require('path')

// Required environment variables for different environments
const requiredVars = {
  development: [
    'NODE_ENV',
    'NEXT_PUBLIC_APP_NAME',
    'NEXT_PUBLIC_API_URL',
    'MONGODB_URI',
    'JWT_SECRET',
    'PORT'
  ],
  production: [
    'NODE_ENV',
    'NEXT_PUBLIC_APP_NAME',
    'NEXT_PUBLIC_API_URL',
    'MONGODB_URI',
    'JWT_SECRET',
    'PORT',
    'CORS_ORIGIN'
  ]
}

// Security validations
const securityChecks = {
  JWT_SECRET: {
    minLength: 32,
    message: 'JWT_SECRET should be at least 32 characters long for security'
  },
  BCRYPT_SALT_ROUNDS: {
    minValue: 10,
    message: 'BCRYPT_SALT_ROUNDS should be at least 10 for security'
  }
}

// Load environment variables from file
const loadEnvFile = (filePath) => {
  if (!fs.existsSync(filePath)) {
    return {}
  }

  const envContent = fs.readFileSync(filePath, 'utf8')
  const envVars = {}

  envContent.split('\n').forEach(line => {
    const trimmedLine = line.trim()
    if (trimmedLine && !trimmedLine.startsWith('#')) {
      const [key, ...valueParts] = trimmedLine.split('=')
      if (key && valueParts.length > 0) {
        envVars[key.trim()] = valueParts.join('=').trim()
      }
    }
  })

  return envVars
}

// Validate environment variables
const validateEnvironment = (envVars, environment) => {
  console.log(`🔍 Validating ${environment} environment variables...`)
  
  const required = requiredVars[environment] || requiredVars.development
  const missing = []
  const warnings = []
  const errors = []

  // Check required variables
  required.forEach(varName => {
    if (!envVars[varName] || envVars[varName].trim() === '') {
      missing.push(varName)
    }
  })

  // Security checks
  Object.entries(securityChecks).forEach(([varName, check]) => {
    const value = envVars[varName]
    if (value) {
      if (check.minLength && value.length < check.minLength) {
        warnings.push(`${varName}: ${check.message}`)
      }
      if (check.minValue && parseInt(value) < check.minValue) {
        warnings.push(`${varName}: ${check.message}`)
      }
    }
  })

  // Environment-specific checks
  if (environment === 'production') {
    // Check for default/insecure values in production
    const insecureDefaults = {
      JWT_SECRET: ['your-super-secret-jwt-key', 'fallback-secret-key'],
      MONGODB_URI: ['mongodb://localhost:27017'],
      CORS_ORIGIN: ['http://localhost:3000']
    }

    Object.entries(insecureDefaults).forEach(([varName, defaults]) => {
      const value = envVars[varName]
      if (value && defaults.some(defaultVal => value.includes(defaultVal))) {
        errors.push(`${varName} appears to use a default/development value in production`)
      }
    })
  }

  // Report results
  console.log('=' .repeat(50))
  
  if (missing.length > 0) {
    console.log('❌ Missing required variables:')
    missing.forEach(varName => console.log(`   - ${varName}`))
  }

  if (warnings.length > 0) {
    console.log('⚠️  Security warnings:')
    warnings.forEach(warning => console.log(`   - ${warning}`))
  }

  if (errors.length > 0) {
    console.log('🚨 Security errors:')
    errors.forEach(error => console.log(`   - ${error}`))
  }

  const isValid = missing.length === 0 && errors.length === 0

  if (isValid) {
    console.log('✅ Environment validation passed!')
    if (warnings.length > 0) {
      console.log('⚠️  Please address the security warnings above.')
    }
  } else {
    console.log('❌ Environment validation failed!')
  }

  return {
    isValid,
    missing,
    warnings,
    errors
  }
}

// Main validation function
const runValidation = () => {
  console.log('🔧 SignPlay Environment Validation')
  console.log('=' .repeat(50))

  const environment = process.env.NODE_ENV || 'development'
  console.log(`Environment: ${environment}`)

  // Check for environment files
  const envFiles = [
    '.env.local',
    '.env',
    'backend/.env'
  ]

  let envVars = { ...process.env }
  let filesFound = 0

  envFiles.forEach(file => {
    const filePath = path.join(__dirname, '..', file)
    if (fs.existsSync(filePath)) {
      console.log(`📄 Found: ${file}`)
      const fileVars = loadEnvFile(filePath)
      envVars = { ...envVars, ...fileVars }
      filesFound++
    }
  })

  if (filesFound === 0) {
    console.log('⚠️  No environment files found. Using system environment variables only.')
  }

  // Validate environment
  const result = validateEnvironment(envVars, environment)

  console.log('=' .repeat(50))
  console.log('📊 Validation Summary:')
  console.log(`Status: ${result.isValid ? '✅ Valid' : '❌ Invalid'}`)
  console.log(`Missing variables: ${result.missing.length}`)
  console.log(`Warnings: ${result.warnings.length}`)
  console.log(`Errors: ${result.errors.length}`)

  if (!result.isValid) {
    console.log('\n💡 Suggestions:')
    console.log('1. Copy .env.example to .env.local: npm run env:copy')
    console.log('2. Update the values in .env.local with your configuration')
    console.log('3. Run this validation again: npm run env:validate')
  }

  process.exit(result.isValid ? 0 : 1)
}

// Handle command line arguments
const args = process.argv.slice(2)
if (args.includes('--help') || args.includes('-h')) {
  console.log(`
SignPlay Environment Validation Script

Usage: node validate-env.js [options]

Options:
  --help, -h     Show this help message

This script validates that all required environment variables are properly set
for the current NODE_ENV (development/production).

Examples:
  NODE_ENV=development node validate-env.js
  NODE_ENV=production node validate-env.js
`)
  process.exit(0)
}

runValidation()