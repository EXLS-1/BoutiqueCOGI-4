const fs = require('fs');
const content = fs.readFileSync('C:\\boutiquecogi4\\lib\\auth\\server.ts', 'utf8');
const lines = content.split('\n');
lines.forEach((l, i) => {
  if (l.includes('guardAuth') || l.includes('is2FAVerified') || l.includes('actionRequireAuth')) {
    console.log((i+1) + ':' + l);
  }
});