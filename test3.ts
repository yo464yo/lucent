import http from 'http';

const req = http.request({
  hostname: 'localhost',
  port: 3000,
  path: '/api/jobs/17730697875513kor0ycnsc2',
  method: 'GET',
}, (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => console.log('STATUS:', res.statusCode, 'BODY:', data));
});
req.end();
