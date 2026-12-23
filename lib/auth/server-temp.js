const fs = require('fs');
let content = fs.readFileSync('lib/auth/server.ts', 'utf8');

// Replace the isMFAEnabled line and add is2FAVerified
const oldLine = 'const isMFAEnabled = isClerkMfaEnabled';
const newLine = 'const isMFAEnabled = isClerkMfaEnabled();\n\n// is2FAVerified: valid when MFA is disabled OR second factor is verified\n// When CLERK_MFA_ENABLED is not "true", 2FA is considered bypassed\nconst is2FAVerified = !isMFAEnabled || hasClerkSecondFactor(session);';

if (content.includes(oldLine)) {
    content = content.replace(oldLine, newLine);
    fs.writeFileSync('lib/auth/server.ts', content);
    console.log('Replaced successfully');
} else {
    console.log('Old line not found. Searching for partial match...');
    // Try partial match
    const partialOld = 'isMFAEnabled = isClerkMfaEnabled';
    if (content.includes(partialOld)) {
        console.log('Found partial match');
    } else {
        console.log('Partial match not found either');
    }
}