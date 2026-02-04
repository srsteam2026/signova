const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db');
const router = express.Router();

// Register (Student only)
router.post('/register', async (req, res) => {
    const { name, register_number, department, dob, email, password } = req.body;

    // Basic validation
    if (!name || !register_number || !email || !password || !department) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const role = 'student'; // Public registration is only for students

        db.run(`INSERT INTO users (name, register_number, department, dob, email, password, role) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [name, register_number, department, dob, email, hashedPassword, role],
            function (err) {
                if (err) {
                    if (err.message.includes('UNIQUE constraint failed')) {
                        return res.status(400).json({ error: 'Register number or Email already exists' });
                    }
                    return res.status(500).json({ error: err.message });
                }
                res.status(201).json({ message: 'Student registered successfully', userId: this.lastID });
            });
    } catch (error) {
        res.status(500).json({ error: 'Server error during registration' });
    }
});

// Login
router.post('/login', (req, res) => {
    const { identifier, password, role } = req.body; // identifier can be email or register_number
    console.log(`[AUTH] Login attempt: ID=${identifier}, Role=${role || 'any'}`);

    if (!identifier || !password) {
        return res.status(400).json({ error: 'Identifier and password are required' });
    }

    // Try finding by email or register_number
    // Note: Request body should send 'email' or 'register_number' or just one field 'identifier'
    // User prompt says: "Login: Register Number, Email, Password" - implying fields.
    // Let's assume the UI sends "identifier" which the user can type either into.
    // Or if the UI has specific fields, let's look at the prompts: 
    // "Login: Register Number, Email, Password" -> Maybe two distinct login options or just one form?
    // "Register Number" OR "Email" is common. I'll search both.

    // Try finding by email or register_number (case-insensitive)
    const query = `SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR register_number = ? COLLATE NOCASE`;

    db.get(query, [identifier, identifier], async (err, user) => {
        if (err) {
            console.error(`[AUTH] DB Error: ${err.message}`);
            return res.status(500).json({ error: err.message });
        }
        if (!user) {
            console.log(`[AUTH] User not found: ${identifier}`);
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            console.log(`[AUTH] Password mismatch for user: ${identifier}`);
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Optional: Strictly enforce role if provided by frontend
        if (role && user.role.toLowerCase() !== role.toLowerCase()) {
            console.log(`[AUTH] Role mismatch: User=${user.role}, Requested=${role}`);
            return res.status(401).json({ error: `You are registered as a ${user.role}, not a ${role}` });
        }

        console.log(`[AUTH] Login successful for: ${identifier} (${user.role})`);

        // Set session
        req.session.user = {
            id: user.id,
            name: user.name,
            role: user.role,
            register_number: user.register_number,
            department: user.department
        };

        // Send response immediately - NO SESSION SAVE BLOCKING
        console.log(`[AUTH] Login success for ${identifier}. Sending data.`);

        const responseData = {
            message: 'Login successful',
            token: 'dummy-token-' + Date.now(),
            user: {
                id: user.id,
                name: user.name,
                role: user.role,
                register_number: user.register_number,
                department: user.department
            }
        };

        res.json(responseData);
        console.log(`[AUTH] Login success for ${identifier}. User details sent.`);
    });
});

// Logout
router.post('/logout', (req, res) => {
    req.session.destroy();
    res.json({ message: 'Logged out successfully' });
});

// Current User (Session check)
router.get('/me', (req, res) => {
    if (req.session.user) {
        res.json({ user: req.session.user });
    } else {
        res.status(401).json({ error: 'Not authenticated' });
    }
});

module.exports = router;
