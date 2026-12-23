const fs = require('fs');
const content = fs.readFileSync('lib/auth/server.ts', 'utf8');
const lines = content.split('\n');
console.log('=== Lines 400-550 ===');
for (let i = 399; i < 550 && i < lines.length; i++) {
  console.log((i+1) + '|' + lines[i]);
}
console.log('=== Lines 550-700 ===');
for (let i = 549; i < 700 && i < lines.length; i++) {
  console.log((i+1) + '|' + lines[i]);
}