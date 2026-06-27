import http from 'http';
import fs from 'fs';
import path from 'path';

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
const chunkDir = path.join(uploadDir, 'test-upload-id');
if (!fs.existsSync(chunkDir)) fs.mkdirSync(chunkDir);
fs.writeFileSync(path.join(chunkDir, '0'), 'test data');

const req = http.request({
  hostname: 'localhost',
  port: 3000,
  path: '/api/upload/complete',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  }
}, (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => console.log('STATUS:', res.statusCode, 'BODY:', data));
});
req.write(JSON.stringify({ uploadId: 'test-upload-id', mimeType: 'text/plain', originalName: 'test.txt' }));
req.end();
