const fetch = require('node-fetch'); // Might need to use dynamic import for node-fetch v3 or just http
const http = require('http');

const data = JSON.stringify({
    identifier: 'admin@college.edu',
    password: 'password123',
    role: 'admin'
});

const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/auth/login',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
};

const req = http.request(options, res => {
    console.log(`StatusCode: ${res.statusCode}`);
    let body = '';
    res.on('data', d => body += d);
    res.on('end', () => {
        console.log('Response:', body);
    });
});

req.on('error', error => {
    console.error(error);
});

req.write(data);
req.end();
