const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const semver = require('semver');

const REQUIRED_VERSIONS = {
  '@libp2p/interface': '^0.1.6',
  '@libp2p/interface-connection': '^5.0.2',
  '@libp2p/interface-libp2p': '^3.0.0',
  '@libp2p/interface-peer-id': '^2.0.0',
  '@libp2p/interface-stream-muxer': '^4.1.2',
  '@libp2p/interface-transport': '^3.0.0'
};

function checkPackageVersions() {
  console.log('Checking libp2p interface versions...');
  
  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
    
    let hasMismatch = false;
    
    for (const [pkg, requiredVersion] of Object.entries(REQUIRED_VERSIONS)) {
      const version = dependencies[pkg];
      if (!version) {
        console.error(`❌ ${pkg} is missing from dependencies`);
        hasMismatch = true;
        continue;
      }

      if (!semver.satisfies(semver.minVersion(version), requiredVersion)) {
        console.error(`❌ ${pkg} version mismatch: expected ${requiredVersion}, got ${version}`);
        hasMismatch = true;
      } else {
        console.log(`✅ ${pkg} version correct: ${version}`);
      }
    }
    
    if (hasMismatch) {
      console.error('\nVersion mismatches detected. Please run:');
      console.error('npm install --legacy-peer-deps');
      process.exit(1);
    }
    
    console.log('\nAll interface versions are correct!');
  } catch (error) {
    console.error('Error checking versions:', error);
    process.exit(1);
  }
}

checkPackageVersions(); 