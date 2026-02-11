const app = require('./src/app');
const PORT = 3000;
const HOST = '0.0.0.0'; // Listen on all network interfaces

app.listen(PORT, HOST, () => {
    console.log(`[SERVER] Electronic Signature System running on:`);
    console.log(`  - Local: http://localhost:${PORT}`);
    console.log(`  - Network: http://192.168.0.195:${PORT} (for QR code scanning)`);
});

