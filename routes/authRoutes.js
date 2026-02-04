const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'secret_key';

router.post('/register', async (req, res) => {
    try {
        const { username, password, role = 'student', name, email, department, dob } = req.body;
        // Basic Validation
        if (!username || !password || !name || !email) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(400).json({ message: 'Username (Register Number) already exists' });
        }

        const user = await User.create({ username, password, role, name, email, department, dob });

        res.status(201).json({ message: 'User registered successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username });

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const token = jwt.sign({ id: user._id, role: user.role, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '1h' });
        res.json({ token, user: { id: user._id, role: user.role, name: user.name, email: user.email } });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
});

const verifyToken = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(403).json({ message: 'No token provided' });

    // Check Bearer
    const tokenStr = token.startsWith('Bearer ') ? token.slice(7) : token;

    jwt.verify(tokenStr, JWT_SECRET, (err, decoded) => {
        if (err) return res.status(401).json({ message: 'Unauthorized' });
        req.user = decoded;
        next();
    });
};

router.get('/me', verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id); // Fetch fresh
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json({ user: { id: user._id, role: user.role, name: user.name, email: user.email, register_number: user.register_number || user.username, department: user.department } });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
