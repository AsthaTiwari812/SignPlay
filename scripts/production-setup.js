#!/usr/bin/env node

/**
 * Production Setup Script
 * Prepares the application for production deployment
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, '..');

console.log('🚀 Setting up SignPlay for production deployment...\n');

/**
 * Check if required files exist
 */
function checkRequiredFiles() {
  console.log('📋 Checking required files...');
  
  const requiredFiles = [
    '.env.production',
    'package.json',
    'backend/package.json',
    'next.config.mjs',
  ];

  const missingFiles = [];
  
  requiredFiles.forEach(file => {
    const filePath = path.join(rootDir, file);
    if (!fs.existsSync(filePath)) {
      missingFiles.push(file);
    }
  });

  if (missingFiles.length > 0) {
    console.error('❌ Missing required files:');
    missingFiles.forEach(file => console.error(`   - ${file}`));
    process.exit(1);
  }

  console.log('✅ All required files present\n');
}

/**
 * Validate environment variables
 */
function validateEnvironment() {
  console.log('🔍 Validating environment variables...');
  
  // Load production environment
  const envPath = path.join(rootDir, '.env.production');
  const envContent = fs.readFileSync(envPath, 'utf8');
  
  const requiredVars = [
    'NODE_ENV',
    'MONGODB_URI',
    'JWT_SECRET',
    'CORS_ORIGIN',
    'NEXT_PUBLIC_API_URL',
    'NEXT_PUBLIC_FRONTEND_URL',
  ];

  const missingVars = [];
  
  requiredVars.forEach(varName => {
    if (!envContent.includes(`${varName}=`) || envContent.includes(`${varName}=your-`)) {
      missingVars.push(varName);
    }
  });

  if (missingVars.length > 0) {
    console.error('❌ Missing or placeholder environment variables:');
    missingVars.forEach(varName => console.error(`   - ${varName}`));
    console.error('\nPlease update .env.production with actual values');
    process.exit(1);
  }

  // Check JWT secret length
  const jwtSecretMatch = envContent.match(/JWT_SECRET=(.+)/);
  if (jwtSecretMatch && jwtSecretMatch[1].length < 32) {
    console.error('❌ JWT_SECRET must be at least 32 characters long for production');
    process.exit(1);
  }

  console.log('✅ Environment variables validated\n');
}

/**
 * Create necessary directories
 */
function createDirectories() {
  console.log('📁 Creating necessary directories...');
  
  const directories = [
    'logs',
    'uploads',
    'backups',
    'tmp',
  ];

  directories.forEach(dir => {
    const dirPath = path.join(rootDir, dir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      console.log(`   Created: ${dir}/`);
    }
  });

  console.log('✅ Directories created\n');
}

/**
 * Install dependencies
 */
function installDependencies() {
  console.log('📦 Installing dependencies...');
  
  try {
    // Install root dependencies
    console.log('   Installing root dependencies...');
    execSync('npm install --production', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });

    // Install backend dependencies
    console.log('   Installing backend dependencies...');
    execSync('npm install --production', { 
      cwd: path.join(rootDir, 'backend'), 
      stdio: 'inherit' 
    });

    console.log('✅ Dependencies installed\n');
  } catch (error) {
    console.error('❌ Failed to install dependencies:', error.message);
    process.exit(1);
  }
}

/**
 * Build application
 */
function buildApplication() {
  console.log('🔨 Building application...');
  
  try {
    execSync('npm run build', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });
    
    console.log('✅ Application built successfully\n');
  } catch (error) {
    console.error('❌ Build failed:', error.message);
    process.exit(1);
  }
}

/**
 * Run security checks
 */
function runSecurityChecks() {
  console.log('🔒 Running security checks...');
  
  try {
    // Check for known vulnerabilities
    execSync('npm audit --audit-level moderate', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });
    
    console.log('✅ Security checks passed\n');
  } catch (error) {
    console.warn('⚠️  Security audit found issues. Please review and fix before deployment.\n');
  }
}

/**
 * Generate deployment summary
 */
function generateDeploymentSummary() {
  console.log('📊 Generating deployment summary...');
  
  const packageJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const envContent = fs.readFileSync(path.join(rootDir, '.env.production'), 'utf8');
  
  const summary = {
    application: {
      name: packageJson.name,
      version: packageJson.version,
      nodeVersion: process.version,
    },
    environment: {
      nodeEnv: envContent.match(/NODE_ENV=(.+)/)?.[1] || 'production',
      apiUrl: envContent.match(/NEXT_PUBLIC_API_URL=(.+)/)?.[1] || 'not set',
      frontendUrl: envContent.match(/NEXT_PUBLIC_FRONTEND_URL=(.+)/)?.[1] || 'not set',
    },
    timestamp: new Date().toISOString(),
  };

  fs.writeFileSync(
    path.join(rootDir, 'deployment-summary.json'), 
    JSON.stringify(summary, null, 2)
  );

  console.log('✅ Deployment summary generated\n');
  console.log('📋 Deployment Summary:');
  console.log(`   Application: ${summary.application.name} v${summary.application.version}`);
  console.log(`   Node.js: ${summary.application.nodeVersion}`);
  console.log(`   Environment: ${summary.environment.nodeEnv}`);
  console.log(`   API URL: ${summary.environment.apiUrl}`);
  console.log(`   Frontend URL: ${summary.environment.frontendUrl}`);
  console.log(`   Timestamp: ${summary.timestamp}\n`);
}

/**
 * Main setup function
 */
async function main() {
  try {
    checkRequiredFiles();
    validateEnvironment();
    createDirectories();
    installDependencies();
    buildApplication();
    runSecurityChecks();
    generateDeploymentSummary();
    
    console.log('🎉 Production setup completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('   1. Review deployment-summary.json');
    console.log('   2. Test the application: npm run start');
    console.log('   3. Deploy to your production environment');
    console.log('   4. Monitor logs and health checks');
    
  } catch (error) {
    console.error('❌ Production setup failed:', error.message);
    process.exit(1);
  }
}

// Run the setup
main();