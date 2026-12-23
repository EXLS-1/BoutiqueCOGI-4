const fs = require('fs');
const content = fs.readFileSync('C:\\boutiquecogi4\\lib\\auth\\server.ts', 'utf8');
const lines = content.split('\n');
lines.forEach((line, i) => {
  if (line.includes('guardAuth') || line.includes('actionRequireAuth') || line.includes('is2FAVerified') || line.includes('isMFAEnabled')) {
    console.log((i + 1) + ': ' + line);
  }
});