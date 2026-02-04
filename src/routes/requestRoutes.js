const express = require('express');
const db = require('../db');
const router = express.Router();

// Middleware to check authentication
const checkAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    next();
};

router.use(checkAuth);

// Create Request (Student)
router.post('/', (req, res) => {
    if (req.session.user.role !== 'student') {
        return res.status(403).json({ error: 'Only students can modify requests' });
    }

    const { letter_type, subject, reason, from_date, to_date } = req.body;

    if (!letter_type || !reason) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    db.run(`INSERT INTO requests (student_id, letter_type, subject, reason, from_date, to_date) VALUES (?, ?, ?, ?, ?, ?)`,
        [req.session.user.id, letter_type, subject, reason, from_date, to_date],
        function (err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.status(201).json({ message: 'Request submitted successfully', id: this.lastID });
        });
});

// Get Stats (Dashboard Summary)
router.get('/stats', async (req, res) => {
    const { role, id } = req.session.user;
    let stats = {};

    const count = (query, params = []) => {
        return new Promise((resolve, reject) => {
            db.get(query, params, (err, row) => {
                if (err) reject(err);
                else resolve(row.count);
            });
        });
    };

    try {
        if (role === 'student') {
            stats.total = await count('SELECT COUNT(*) as count FROM requests WHERE student_id = ?', [id]);
            stats.pending = await count('SELECT COUNT(*) as count FROM requests WHERE student_id = ? AND admin_status = "Pending"', [id]);
            stats.approved = await count('SELECT COUNT(*) as count FROM requests WHERE student_id = ? AND admin_status = "Approved"', [id]);
            stats.rejected = await count('SELECT COUNT(*) as count FROM requests WHERE student_id = ? AND (tutor_status = "Rejected" OR hod_status = "Rejected" OR principal_status = "Rejected" OR admin_status = "Rejected")', [id]);
        } else if (role === 'tutor') {
            stats.total = await count('SELECT COUNT(*) as count FROM requests');
            stats.pending = await count('SELECT COUNT(*) as count FROM requests WHERE tutor_status = "Pending"');
            stats.approved = await count('SELECT COUNT(*) as count FROM requests WHERE tutor_status = "Approved"');
            stats.rejected = await count('SELECT COUNT(*) as count FROM requests WHERE tutor_status = "Rejected"');
        } else if (role === 'hod') {
            stats.waiting = await count('SELECT COUNT(*) as count FROM requests WHERE tutor_status = "Approved" AND hod_status = "Pending"');
            stats.approved = await count('SELECT COUNT(*) as count FROM requests WHERE hod_status = "Approved"');
            stats.rejected = await count('SELECT COUNT(*) as count FROM requests WHERE hod_status = "Rejected"');
        } else if (role === 'principal') {
            stats.waiting = await count('SELECT COUNT(*) as count FROM requests WHERE hod_status = "Approved" AND principal_status = "Pending"');
            stats.approved = await count('SELECT COUNT(*) as count FROM requests WHERE principal_status = "Approved"');
            stats.rejected = await count('SELECT COUNT(*) as count FROM requests WHERE principal_status = "Rejected"');
        } else if (role === 'admin') {
            stats.waiting = await count('SELECT COUNT(*) as count FROM requests WHERE principal_status = "Approved" AND admin_status = "Pending"');
            stats.approved = await count('SELECT COUNT(*) as count FROM requests WHERE admin_status = "Approved"');
            stats.rejected = await count('SELECT COUNT(*) as count FROM requests WHERE admin_status = "Rejected"');
            stats.total_students = await count('SELECT COUNT(*) as count FROM users WHERE role = "student"');
        }
        res.json(stats);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get Requests (Filtered by Role & Workflow)
router.get('/', (req, res) => {
    const { role, id } = req.session.user;
    let query = '';
    let params = [];

    if (role === 'student') {
        query = `SELECT * FROM requests WHERE student_id = ? ORDER BY created_at DESC`;
        params = [id];
    } else if (role === 'tutor') {
        // Tutor sees requests that haven't been processed by them yet, or their history
        query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.tutor_status = 'Pending' ORDER BY r.created_at ASC`;
    } else if (role === 'hod') {
        // HOD only sees requests approved by Tutor
        query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.tutor_status = 'Approved' AND r.hod_status = 'Pending' ORDER BY r.created_at ASC`;
    } else if (role === 'principal') {
        // Principal only sees requests approved by HOD
        query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.hod_status = 'Approved' AND r.principal_status = 'Pending' ORDER BY r.created_at ASC`;
    } else if (role === 'admin') {
        // Admin now only sees requests approved by Principal
        query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.principal_status = 'Approved' AND r.admin_status = 'Pending' ORDER BY r.created_at ASC`;
    }

    db.all(query, params, (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

const { sendEmail } = require('../utils/mailer');

router.put('/:id/action', (req, res) => {
    const { id } = req.params;
    const { action, comment } = req.body; // action: 'approve' or 'reject'
    const { role } = req.session.user;

    if (!['approve', 'reject'].includes(action)) {
        return res.status(400).json({ error: 'Invalid action' });
    }

    const statusValue = action === 'approve' ? 'Approved' : 'Rejected';
    let updateQuery = '';
    let params = [statusValue, comment || '', id];

    if (role === 'tutor') {
        updateQuery = `UPDATE requests SET tutor_status = ?, tutor_comment = ? WHERE id = ?`;
    } else if (role === 'hod') {
        updateQuery = `UPDATE requests SET hod_status = ?, hod_comment = ? WHERE id = ?`;
    } else if (role === 'principal') {
        updateQuery = `UPDATE requests SET principal_status = ?, principal_comment = ? WHERE id = ?`;
    } else if (role === 'admin') {
        updateQuery = `UPDATE requests SET admin_status = ?, admin_comment = ? WHERE id = ?`;
    } else {
        return res.status(403).json({ error: 'Unauthorized role' });
    }

    db.run(updateQuery, params, function (err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (this.changes === 0) {
            return res.status(404).json({ error: 'Request not found' });
        }

        // Send Email Notification (Async)
        db.get(`SELECT r.*, u.email, u.name as student_name FROM requests r JOIN users u ON r.student_id = u.id WHERE r.id = ?`, [id], (err, reqData) => {
            if (!err && reqData) {
                const subject = `Letter Request Update - ${reqData.letter_type}`;
                const text = `Hi ${reqData.student_name},\n\nYour request for ${reqData.letter_type} has been ${statusValue} by the ${role.toUpperCase()}.\n\nRemarks: ${comment || 'No further comments'}.\n\nYou can log in and view your signed letter now.\n\nBest regards,\nCollege Administration`;
                sendEmail(reqData.email, subject, text);
            }
        });

        res.json({ message: 'Request updated successfully' });
    });
});

module.exports = router;
