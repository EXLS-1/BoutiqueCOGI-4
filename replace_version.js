const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));

function replaceVersion(obj, oldVer, newVer) {
  if (!obj) return;
  Object.keys(obj).forEach(k => {
    if (obj[k] === oldVer) obj[k] = newVer;
    if (typeof obj[k] === 'object' && obj[k] !== null) replaceVersion(obj[k], oldVer, newVer);
  });
}

replaceVersion(pkg, '8.0.0-rc.24', '7.10.1');
fs.writeFileSync('./package.json', JSON.stringify(pkg, null, 2));
console.log('Done');