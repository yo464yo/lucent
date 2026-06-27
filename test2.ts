import http from 'http';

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
req.write(JSON.stringify({ uploadId: 'test', mimeType: 'text/plain', originalName: 'test.txt' }));
req.end();
