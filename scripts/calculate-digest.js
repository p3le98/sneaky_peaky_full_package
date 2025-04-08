const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function calculateDirectoryDigest(directory) {
  const hash = crypto.createHash('sha256');
  const files = getAllFiles(directory);
  
  files.sort().forEach(file => {
    const filePath = path.join(directory, file);
    const fileContent = fs.readFileSync(filePath);
    hash.update(fileContent);
  });

  return `sha256:${hash.digest('hex')}`;
}

function getAllFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  
  files.forEach(file => {
    const filePath = path.join(dir, file);
    if (fs.statSync(filePath).isDirectory()) {
      getAllFiles(filePath, fileList);
    } else {
      fileList.push(filePath);
    }
  });

  return fileList;
}

function calculateFileDigest(filePath) {
  const fileContent = fs.readFileSync(filePath);
  const hash = crypto.createHash('sha256');
  hash.update(fileContent);
  return `sha256:${hash.digest('hex')}`;
}

module.exports = {
  calculateDirectoryDigest,
  calculateFileDigest
}; 