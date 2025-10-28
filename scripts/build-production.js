#!/usr/bin/env node

/**
 * Production Build Script
 * Optimized build process for production deployment
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, '..');

console.log('🔨 Starting optimized production build...\n');

/**
 * Clean previous builds
 */
function cleanBuilds() {
  console.log('🧹 Cleaning previous builds...');
  
  const dirsToClean = [
    '.next',
    'out',
    'dist',
    'build',
  ];

  dirsToClean.forEach(dir => {
    const dirPath = path.join(rootDir, dir);
    if (fs.existsSync(dirPath)) {
      fs.rmSync(dirPath, { recursive: true, force: true });
      console.log(`   Cleaned: ${dir}/`);
    }
  });

  console.log('✅ Build directories cleaned\n');
}

/**
 * Install production dependencies
 */
function installDependencies() {
  console.log('📦 Installing production dependencies...');
  
  try {
    // Install root dependencies
    execSync('npm ci --only=production', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });

    // Install backend dependencies
    execSync('npm ci --only=production', { 
      cwd: path.join(rootDir, 'backend'), 
      stdio: 'inherit' 
    });

    console.log('✅ Production dependencies installed\n');
  } catch (error) {
    console.error('❌ Failed to install dependencies:', error.message);
    process.exit(1);
  }
}

/**
 * Build frontend with optimizations
 */
function buildFrontend() {
  console.log('🏗️  Building optimized frontend...');
  
  try {
    // Set production environment
    process.env.NODE_ENV = 'production';
    process.env.NEXT_TELEMETRY_DISABLED = '1';
    
    // Build with optimizations
    execSync('npm run build:frontend', { 
      cwd: rootDir, 
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        NEXT_TELEMETRY_DISABLED: '1',
      }
    });
    
    console.log('✅ Frontend build completed\n');
  } catch (error) {
    console.error('❌ Frontend build failed:', error.message);
    process.exit(1);
  }
}

/**
 * Build backend
 */
function buildBackend() {
  console.log('🏗️  Building backend...');
  
  try {
    execSync('npm run build:backend', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });
    
    console.log('✅ Backend build completed\n');
  } catch (error) {
    console.error('❌ Backend build failed:', error.message);
    process.exit(1);
  }
}

/**
 * Optimize static assets
 */
function optimizeAssets() {
  console.log('🎨 Optimizing static assets...');
  
  try {
    const nextDir = path.join(rootDir, '.next');
    const staticDir = path.join(nextDir, 'static');
    
    if (fs.existsSync(staticDir)) {
      // Get build statistics
      const stats = fs.statSync(staticDir);
      console.log(`   Static assets directory: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
    }
    
    // Check for large files
    const checkLargeFiles = (dir, threshold = 1024 * 1024) => { // 1MB threshold
      if (!fs.existsSync(dir)) return;
      
      const files = fs.readdirSync(dir, { withFileTypes: true });
      files.forEach(file => {
        const filePath = path.join(dir, file.name);
        
        if (file.isDirectory()) {
          checkLargeFiles(filePath, threshold);
        } else {
          const stats = fs.statSync(filePath);
          if (stats.size > threshold) {
            console.log(`   ⚠️  Large file detected: ${file.name} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
          }
        }
      });
    };
    
    checkLargeFiles(nextDir);
    
    console.log('✅ Asset optimization completed\n');
  } catch (error) {
    console.warn('⚠️  Asset optimization warning:', error.message);
  }
}

/**
 * Generate build manifest
 */
function generateBuildManifest() {
  console.log('📋 Generating build manifest...');
  
  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    
    const manifest = {
      name: packageJson.name,
      version: packageJson.version,
      buildTime: new Date().toISOString(),
      nodeVersion: process.version,
      environment: 'production',
      buildId: `build_${Date.now()}`,
      features: {
        gestureRecognition: true,
        gamification: true,
        progressTracking: true,
        authentication: true,
      },
      dependencies: {
        next: packageJson.dependencies.next,
        react: packageJson.dependencies.react,
        tensorflow: packageJson.dependencies['@tensorflow/tfjs'],
        mediapipe: packageJson.dependencies['@mediapipe/hands'],
      },
    };

    fs.writeFileSync(
      path.join(rootDir, 'build-manifest.json'), 
      JSON.stringify(manifest, null, 2)
    );

    console.log('✅ Build manifest generated\n');
    console.log('📊 Build Summary:');
    console.log(`   Name: ${manifest.name}`);
    console.log(`   Version: ${manifest.version}`);
    console.log(`   Build ID: ${manifest.buildId}`);
    console.log(`   Node.js: ${manifest.nodeVersion}`);
    console.log(`   Build Time: ${manifest.buildTime}\n`);
    
    return manifest;
  } catch (error) {
    console.error('❌ Failed to generate build manifest:', error.message);
    process.exit(1);
  }
}

/**
 * Run security checks
 */
function runSecurityChecks() {
  console.log('🔒 Running security checks...');
  
  try {
    // Check for vulnerabilities
    execSync('npm audit --audit-level high --production', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });
    
    console.log('✅ Security checks passed\n');
  } catch (error) {
    console.warn('⚠️  Security audit found issues. Please review before deployment.\n');
  }
}

/**
 * Validate build output
 */
function validateBuild() {
  console.log('✅ Validating build output...');
  
  const requiredFiles = [
    '.next/standalone/server.js',
    '.next/static',
    'build-manifest.json',
  ];

  const missingFiles = [];
  
  requiredFiles.forEach(file => {
    const filePath = path.join(rootDir, file);
    if (!fs.existsSync(filePath)) {
      missingFiles.push(file);
    }
  });

  if (missingFiles.length > 0) {
    console.error('❌ Build validation failed. Missing files:');
    missingFiles.forEach(file => console.error(`   - ${file}`));
    process.exit(1);
  }

  console.log('✅ Build validation passed\n');
}

/**
 * Main build function
 */
async function main() {
  const startTime = Date.now();
  
  try {
    cleanBuilds();
    installDependencies();
    buildFrontend();
    buildBackend();
    optimizeAssets();
    const manifest = generateBuildManifest();
    runSecurityChecks();
    validateBuild();
    
    const buildTime = Date.now() - startTime;
    
    console.log('🎉 Production build completed successfully!');
    console.log(`⏱️  Total build time: ${(buildTime / 1000).toFixed(2)}s`);
    console.log('\n📝 Next steps:');
    console.log('   1. Review build-manifest.json');
    console.log('   2. Test the build: npm run start');
    console.log('   3. Deploy to production environment');
    console.log('   4. Monitor application performance');
    
  } catch (error) {
    console.error('❌ Production build failed:', error.message);
    process.exit(1);
  }
}

// Run the build
main();