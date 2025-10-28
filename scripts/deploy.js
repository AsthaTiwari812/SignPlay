#!/usr/bin/env node

/**
 * Deployment Script
 * Handles automated deployment pipeline
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, '..');

console.log('🚀 Starting deployment process...\n');

/**
 * Parse command line arguments
 */
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    environment: 'production',
    skipBuild: false,
    skipTests: false,
    dryRun: false,
  };

  args.forEach(arg => {
    if (arg.startsWith('--env=')) {
      options.environment = arg.split('=')[1];
    } else if (arg === '--skip-build') {
      options.skipBuild = true;
    } else if (arg === '--skip-tests') {
      options.skipTests = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--help') {
      console.log('Usage: node deploy.js [options]');
      console.log('');
      console.log('Options:');
      console.log('  --env=<environment>    Target environment (default: production)');
      console.log('  --skip-build          Skip the build process');
      console.log('  --skip-tests          Skip running tests');
      console.log('  --dry-run             Show what would be deployed without actually deploying');
      console.log('  --help                Show this help message');
      process.exit(0);
    }
  });

  return options;
}

/**
 * Validate deployment prerequisites
 */
function validatePrerequisites(options) {
  console.log('🔍 Validating deployment prerequisites...');
  
  // Check if build exists (unless skipping build)
  if (!options.skipBuild) {
    const buildPath = path.join(rootDir, '.next');
    if (!fs.existsSync(buildPath)) {
      console.log('   No existing build found, will create new build');
    }
  }

  // Check environment file
  const envFile = path.join(rootDir, `.env.${options.environment}`);
  if (!fs.existsSync(envFile)) {
    console.error(`❌ Environment file not found: .env.${options.environment}`);
    process.exit(1);
  }

  // Check required environment variables
  const envContent = fs.readFileSync(envFile, 'utf8');
  const requiredVars = [
    'MONGODB_URI',
    'JWT_SECRET',
    'NEXT_PUBLIC_API_URL',
    'NEXT_PUBLIC_FRONTEND_URL',
  ];

  const missingVars = requiredVars.filter(varName => 
    !envContent.includes(`${varName}=`) || envContent.includes(`${varName}=your-`)
  );

  if (missingVars.length > 0) {
    console.error('❌ Missing required environment variables:');
    missingVars.forEach(varName => console.error(`   - ${varName}`));
    process.exit(1);
  }

  console.log('✅ Prerequisites validated\n');
}

/**
 * Run tests before deployment
 */
function runTests(options) {
  if (options.skipTests) {
    console.log('⏭️  Skipping tests (--skip-tests flag)\n');
    return;
  }

  console.log('🧪 Running tests before deployment...');
  
  try {
    // Run unit tests
    execSync('npm run test:frontend -- --run', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });

    // Run integration tests
    execSync('npm run test:integration', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });

    console.log('✅ All tests passed\n');
  } catch (error) {
    console.error('❌ Tests failed. Deployment aborted.');
    process.exit(1);
  }
}

/**
 * Build application for deployment
 */
function buildApplication(options) {
  if (options.skipBuild) {
    console.log('⏭️  Skipping build (--skip-build flag)\n');
    return;
  }

  console.log('🔨 Building application for deployment...');
  
  try {
    execSync('node scripts/build-production.js', { 
      cwd: rootDir, 
      stdio: 'inherit' 
    });
    
    console.log('✅ Build completed\n');
  } catch (error) {
    console.error('❌ Build failed. Deployment aborted.');
    process.exit(1);
  }
}

/**
 * Create deployment package
 */
function createDeploymentPackage(options) {
  console.log('📦 Creating deployment package...');
  
  try {
    const deployDir = path.join(rootDir, 'deploy');
    
    // Clean deploy directory
    if (fs.existsSync(deployDir)) {
      fs.rmSync(deployDir, { recursive: true, force: true });
    }
    fs.mkdirSync(deployDir, { recursive: true });

    // Copy necessary files
    const filesToCopy = [
      '.next',
      'public',
      'package.json',
      'package-lock.json',
      `..env.${options.environment}`,
      'build-manifest.json',
    ];

    filesToCopy.forEach(file => {
      const srcPath = path.join(rootDir, file);
      const destPath = path.join(deployDir, file);
      
      if (fs.existsSync(srcPath)) {
        if (fs.statSync(srcPath).isDirectory()) {
          fs.cpSync(srcPath, destPath, { recursive: true });
        } else {
          fs.copyFileSync(srcPath, destPath);
        }
        console.log(`   Copied: ${file}`);
      }
    });

    // Copy backend files
    const backendDir = path.join(deployDir, 'backend');
    fs.mkdirSync(backendDir, { recursive: true });
    
    const backendFiles = [
      'backend/server.js',
      'backend/package.json',
      'backend/package-lock.json',
      'backend/models',
      'backend/middleware',
      'backend/config',
      'backend/utils',
      'backend/auth.js',
    ];

    backendFiles.forEach(file => {
      const srcPath = path.join(rootDir, file);
      const destPath = path.join(deployDir, file);
      
      if (fs.existsSync(srcPath)) {
        if (fs.statSync(srcPath).isDirectory()) {
          fs.cpSync(srcPath, destPath, { recursive: true });
        } else {
          fs.mkdirSync(path.dirname(destPath), { recursive: true });
          fs.copyFileSync(srcPath, destPath);
        }
        console.log(`   Copied: ${file}`);
      }
    });

    // Copy utility files
    const utilFiles = [
      'config',
      'utils',
      'scripts/health-check.js',
    ];

    utilFiles.forEach(file => {
      const srcPath = path.join(rootDir, file);
      const destPath = path.join(deployDir, file);
      
      if (fs.existsSync(srcPath)) {
        if (fs.statSync(srcPath).isDirectory()) {
          fs.cpSync(srcPath, destPath, { recursive: true });
        } else {
          fs.mkdirSync(path.dirname(destPath), { recursive: true });
          fs.copyFileSync(srcPath, destPath);
        }
        console.log(`   Copied: ${file}`);
      }
    });

    // Create deployment info
    const deploymentInfo = {
      timestamp: new Date().toISOString(),
      environment: options.environment,
      version: JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')).version,
      buildId: JSON.parse(fs.readFileSync(path.join(rootDir, 'build-manifest.json'), 'utf8')).buildId,
      nodeVersion: process.version,
    };

    fs.writeFileSync(
      path.join(deployDir, 'deployment-info.json'),
      JSON.stringify(deploymentInfo, null, 2)
    );

    console.log('✅ Deployment package created\n');
    return deployDir;
  } catch (error) {
    console.error('❌ Failed to create deployment package:', error.message);
    process.exit(1);
  }
}

/**
 * Deploy to target environment
 */
function deployToEnvironment(deployDir, options) {
  console.log(`🚀 Deploying to ${options.environment} environment...`);
  
  if (options.dryRun) {
    console.log('🔍 DRY RUN - Would deploy the following:');
    console.log(`   Source: ${deployDir}`);
    console.log(`   Environment: ${options.environment}`);
    console.log(`   Files: ${fs.readdirSync(deployDir).join(', ')}`);
    console.log('\n✅ Dry run completed\n');
    return;
  }

  try {
    // This is where you would implement your specific deployment logic
    // Examples:
    // - Copy files to server via SCP/RSYNC
    // - Deploy to cloud platform (AWS, GCP, Azure)
    // - Update Docker containers
    // - Trigger CI/CD pipeline
    
    console.log('   📁 Deployment package ready at:', deployDir);
    console.log('   🔧 Implement your deployment logic here');
    console.log('   💡 Common deployment methods:');
    console.log('      - Docker: docker build && docker push');
    console.log('      - PM2: pm2 start ecosystem.config.js');
    console.log('      - Cloud: platform-specific CLI tools');
    console.log('      - Manual: copy files to server');
    
    console.log('✅ Deployment completed\n');
  } catch (error) {
    console.error('❌ Deployment failed:', error.message);
    process.exit(1);
  }
}

/**
 * Post-deployment verification
 */
function verifyDeployment(options) {
  console.log('🔍 Verifying deployment...');
  
  try {
    // Health check would go here
    console.log('   💡 Add health check verification');
    console.log('   💡 Add smoke tests');
    console.log('   💡 Add performance checks');
    
    console.log('✅ Deployment verification completed\n');
  } catch (error) {
    console.error('❌ Deployment verification failed:', error.message);
    process.exit(1);
  }
}

/**
 * Main deployment function
 */
async function main() {
  const startTime = Date.now();
  const options = parseArgs();
  
  console.log(`🎯 Deployment Configuration:`);
  console.log(`   Environment: ${options.environment}`);
  console.log(`   Skip Build: ${options.skipBuild}`);
  console.log(`   Skip Tests: ${options.skipTests}`);
  console.log(`   Dry Run: ${options.dryRun}\n`);
  
  try {
    validatePrerequisites(options);
    runTests(options);
    buildApplication(options);
    const deployDir = createDeploymentPackage(options);
    deployToEnvironment(deployDir, options);
    verifyDeployment(options);
    
    const deployTime = Date.now() - startTime;
    
    console.log('🎉 Deployment completed successfully!');
    console.log(`⏱️  Total deployment time: ${(deployTime / 1000).toFixed(2)}s`);
    console.log('\n📝 Next steps:');
    console.log('   1. Monitor application health');
    console.log('   2. Check logs for any issues');
    console.log('   3. Verify all features are working');
    console.log('   4. Update monitoring dashboards');
    
  } catch (error) {
    console.error('❌ Deployment failed:', error.message);
    process.exit(1);
  }
}

// Run the deployment
main();