const express = require('express');
const cors = require('cors');
const path = require('path');
const session = require('express-session');

const app = express();

// Middleware
app.use((req, res, next) => {
    const userStatus = req.session && req.session.user ? `[USER: ${req.session.user.id}]` : '[ANONYMOUS]';
    console.log(`[DEBUG_REQ] ${userStatus} ${req.method} ${req.url}`);
    next();
});

// Configure CORS for cross-origin session support (e.g. port 5500 to 3000)
app.use(cors({
    origin: (origin, callback) => {
        // Allow local origins and network IPs
        if (!origin || origin.includes('127.0.0.1') || origin.includes('localhost') || origin.includes('192.168.')) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

// Session Setup
app.use(session({
    secret: 'your_secret_key_here',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Routes
const authRoutes = require('./routes/authRoutes');
const requestRoutes = require('./routes/requestRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);

// View Routes (Serve HTML)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

module.exports = app;
