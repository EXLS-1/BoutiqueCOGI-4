const fs = require('fs');
const content = fs.readFileSync('C:\\boutiquecogi4\\lib\\auth\\server.ts', 'utf8');
const lines = content.split('\n');

// Find all lines with is2FAVerified
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('is2FAVerified')) {
    console.log((i+1) + ': ' + lines[i].substring(0, 200));
  }
}

// Also find guardAuth and actionRequireAuth
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('guardAuth') || lines[i].includes('actionRequireAuth')) {
    console.log((i+1) + ': ' + lines[i].substring(0, 200));
  }
}