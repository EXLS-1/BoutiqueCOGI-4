// Test script for UUID v7
const crypto = require('node:crypto');

function generateUUIDv7() {
  const now = Date.now();
  const timeLow = now & 0xFFFFFFFF;
  const timeMid = (now >>> 32) & 0xFFFF;
  const timeHiAndVersion = (now >>> 48) & 0x0fff;
  const randomBytes = crypto.randomBytes(8);
  const buf = Buffer.alloc(16);
  buf.writeUInt32BE(timeLow, 0);
  buf.writeUInt16BE(timeMid, 4);
  buf.writeUInt16BE(timeHiAndVersion | 0x7000, 6);
  buf[8] = (randomBytes[0] & 0x3f) | 0x80;
  buf[9] = randomBytes[1];
  buf.set(randomBytes.slice(2), 10);
  return [
    buf.slice(0, 4).toString('hex'),
    buf.slice(4, 6).toString('hex'),
    buf.slice(6, 8).toString('hex'),
    buf.slice(8, 10).toString('hex'),
    buf.slice(10, 16).toString('hex'),
  ].join('-');
}

function isValidUuid(str) {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

function isValidUuidV7(str) {
  if (!isValidUuid(str)) return false;
  const versionNibble = parseInt(str.split('-')[2].charAt(0), 16);
  return versionNibble === 7;
}

// Generate and test
const uuid = generateUUIDv7();
console.log('Generated UUID:', uuid);
console.log('Valid UUID format:', isValidUuid(uuid));
console.log('Valid UUID v7:', isValidUuidV7(uuid));
// Verify version nibble is 7 (binary 0111)
const thirdGroup = uuid.split('-')[2];
console.log('Third group:', thirdGroup);
console.log('First hex char:', thirdGroup.charAt(0), '-> nibble:', parseInt(thirdGroup.charAt(0), 16));