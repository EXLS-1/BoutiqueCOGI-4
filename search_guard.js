const fs = require('fs');
const content = fs.readFileSync('lib/auth/server.ts', 'utf8');
console.log('Contains guardAuth:', content.includes('guardAuth'));
console.log('Contains is2FAVerified:', content.includes('is2FAVerified'));
console.log('Total lines:', content.split('\n').length);