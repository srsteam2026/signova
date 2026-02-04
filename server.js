const app = require('./src/app');
const PORT = 3000;

app.listen(PORT, () => {
    console.log(`[SERVER] Electronic Signature System running on http://localhost:${PORT}`);
});

