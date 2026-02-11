const express = require('express');
const db = require('../db');
const { sendEmail } = require('../utils/mailer');
const router = express.Router();

// Middleware to check authentication
const checkAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    next();
};

// Public Verification Endpoint (No Auth Required)
router.get('/public/:id', (req, res) => {
    const { id } = req.params;
    db.get('SELECT r.*, u.name, u.register_number, u.department FROM requests r JOIN users u ON r.student_id = u.id WHERE r.id = ?', [id], (err, row) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        if (!row) return res.status(404).json({ error: 'Request not found' });
        res.json(row);
    });
});

router.use(checkAuth);

// Letter types that require admin approval (full chain: tutor → hod → principal → admin)
const ADMIN_REQUIRED_LETTERS = ['Fees Permission', 'Hostel Vacating'];

// Letter types that require COE approval (exam related: tutor → hod → coe)
const COE_REQUIRED_LETTERS = ['Exam', 'Hall Ticket', 'Revaluation', 'Supplementary', 'Arrear'];

// Letter types that require Warden approval (hostel related: warden only)
const WARDEN_REQUIRED_LETTERS = ['Hostel Outpass', 'Outpass'];

// Check if letter type requires admin approval
const requiresAdminApproval = (letterType) => {
    return ADMIN_REQUIRED_LETTERS.some(type => 
        letterType && letterType.toLowerCase().includes(type.toLowerCase())
    );
};

// Check if letter type requires COE approval (exam related)
const requiresCOEApproval = (letterType) => {
    return COE_REQUIRED_LETTERS.some(type => 
        letterType && letterType.toLowerCase().includes(type.toLowerCase())
    );
};

// Check if letter type requires Warden approval (hostel outpass)
const requiresWardenApproval = (letterType) => {
    return WARDEN_REQUIRED_LETTERS.some(type => 
        letterType && letterType.toLowerCase().includes(type.toLowerCase())
    );
};

// Helper function to get next approver's email
const getNextApproverEmail = (role, letterType, callback) => {
    let nextRole = '';
    const isCOELetter = requiresCOEApproval(letterType);
    const isAdminLetter = requiresAdminApproval(letterType);
    const isWardenLetter = requiresWardenApproval(letterType);
    
    if (role === 'student') {
        nextRole = 'tutor';
    } else if (role === 'tutor') {
        nextRole = 'hod';
    } else if (role === 'hod') {
        // COE letters go to COE, others go to Principal
        nextRole = isCOELetter ? 'coe' : 'principal';
    } else if (role === 'principal') {
        // Warden letters go to warden, Admin letters go to admin
        if (isWardenLetter) {
            nextRole = 'warden';
        } else if (isAdminLetter) {
            nextRole = 'admin';
        }
        // Other letters: Principal is final
    }
    // COE, Warden, Admin are final for their respective letter types
    
    if (!nextRole) {
        callback(null, null);
        return;
    }
    
    db.get(`SELECT email, name FROM users WHERE role = ? LIMIT 1`, [nextRole], (err, user) => {
        if (err || !user) {
            callback(null, null);
        } else {
            callback(user.email, user.name, nextRole);
        }
    });
};

// Send notification to next approver in chain
const notifyNextApprover = (requestData, fromRole, studentName) => {
    getNextApproverEmail(fromRole, requestData.letter_type, (email, approverName, nextRole) => {
        if (email) {
            const subject = `New Letter Request Pending Your Approval - ${requestData.letter_type}`;
            const html = `
                <h2>New Request Requires Your Approval</h2>
                <p>Dear ${approverName || nextRole.toUpperCase()},</p>
                <p>A new letter request has been ${fromRole === 'student' ? 'submitted' : 'forwarded to you for approval'}.</p>
                <br>
                <table style="border-collapse: collapse; width: 100%; max-width: 500px;">
                    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Student Name:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${studentName}</td></tr>
                    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Letter Type:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${requestData.letter_type}</td></tr>
                    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Subject:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${requestData.subject || 'N/A'}</td></tr>
                    <tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>Reason:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${requestData.reason}</td></tr>
                    ${requestData.from_date ? `<tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>From Date:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${requestData.from_date}</td></tr>` : ''}
                    ${requestData.to_date ? `<tr><td style="padding: 8px; border: 1px solid #ddd;"><strong>To Date:</strong></td><td style="padding: 8px; border: 1px solid #ddd;">${requestData.to_date}</td></tr>` : ''}
                </table>
                <br>
                <p>Please log in to the Electronic Signature System to review and take action.</p>
                <p style="margin-top: 20px;">Best regards,<br>Electronic Signature System</p>
            `;
            const text = `New letter request from ${studentName} requires your approval. Type: ${requestData.letter_type}. Please log in to review.`;
            
            sendEmail(email, subject, text, html);
            console.log(`[NOTIFICATION] Email sent to ${nextRole} (${email}) for request ID: ${requestData.id || 'new'}`);
        }
    });
};

// Create Request (Student)
router.post('/', (req, res) => {
    if (req.session.user.role !== 'student') {
        return res.status(403).json({ error: 'Only students can modify requests' });
    }

    const { letter_type, subject, reason, from_date, to_date, team_members } = req.body;

    if (!letter_type || !reason) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    db.run(`INSERT INTO requests (student_id, letter_type, subject, reason, from_date, to_date, team_members) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [req.session.user.id, letter_type, subject, reason, from_date, to_date, team_members || null],
        function (err) {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            
            // Notify Tutor when student submits a new request
            const requestData = { id: this.lastID, letter_type, subject, reason, from_date, to_date };
            notifyNextApprover(requestData, 'student', req.session.user.name);
            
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
            stats.total = await count('SELECT COUNT(*) as count FROM requests WHERE tutor_status = "Approved"');
            stats.pending = await count('SELECT COUNT(*) as count FROM requests WHERE tutor_status = "Approved" AND hod_status = "Pending"'); // "Waiting" in UI
            stats.approved = await count('SELECT COUNT(*) as count FROM requests WHERE hod_status = "Approved"');
            stats.rejected = await count('SELECT COUNT(*) as count FROM requests WHERE hod_status = "Rejected"');
        } else if (role === 'principal') {
            stats.total = await count('SELECT COUNT(*) as count FROM requests WHERE hod_status = "Approved"');
            stats.pending = await count('SELECT COUNT(*) as count FROM requests WHERE hod_status = "Approved" AND principal_status = "Pending"'); // "Waiting" in UI
            stats.approved = await count('SELECT COUNT(*) as count FROM requests WHERE principal_status = "Approved"');
            stats.rejected = await count('SELECT COUNT(*) as count FROM requests WHERE principal_status = "Rejected"');
        } else if (role === 'admin') {
            stats.total = await count('SELECT COUNT(*) as count FROM requests WHERE principal_status = "Approved"');
            stats.pending = await count('SELECT COUNT(*) as count FROM requests WHERE principal_status = "Approved" AND admin_status = "Pending"'); // "Waiting" in UI
            stats.approved = await count('SELECT COUNT(*) as count FROM requests WHERE admin_status = "Approved"');
            stats.rejected = await count('SELECT COUNT(*) as count FROM requests WHERE admin_status = "Rejected"');
            stats.total_students = await count('SELECT COUNT(*) as count FROM users WHERE role = "student"');
        } else if (role === 'coe') {
            // COE only sees exam-related letters
            const examFilter = "(letter_type LIKE '%Exam%' OR letter_type LIKE '%Hall Ticket%' OR letter_type LIKE '%Revaluation%' OR letter_type LIKE '%Supplementary%' OR letter_type LIKE '%Arrear%')";
            stats.total = await count(`SELECT COUNT(*) as count FROM requests WHERE hod_status = "Approved" AND ${examFilter}`);
            stats.pending = await count(`SELECT COUNT(*) as count FROM requests WHERE hod_status = "Approved" AND coe_status = "Pending" AND ${examFilter}`);
            stats.approved = await count(`SELECT COUNT(*) as count FROM requests WHERE coe_status = "Approved" AND ${examFilter}`);
            stats.rejected = await count(`SELECT COUNT(*) as count FROM requests WHERE coe_status = "Rejected" AND ${examFilter}`);
        } else if (role === 'warden') {
            // Warden only sees outpass letters after principal approval
            const outpassFilter = "(letter_type LIKE '%Outpass%' OR letter_type LIKE '%Hostel Outpass%')";
            stats.total = await count(`SELECT COUNT(*) as count FROM requests WHERE principal_status = "Approved" AND ${outpassFilter}`);
            stats.pending = await count(`SELECT COUNT(*) as count FROM requests WHERE principal_status = "Approved" AND warden_status = "Pending" AND ${outpassFilter}`);
            stats.approved = await count(`SELECT COUNT(*) as count FROM requests WHERE warden_status = "Approved" AND ${outpassFilter}`);
            stats.rejected = await count(`SELECT COUNT(*) as count FROM requests WHERE warden_status = "Rejected" AND ${outpassFilter}`);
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

    const { type } = req.query; // 'history' or undefined (pending)

    if (role === 'student') {
        query = `SELECT * FROM requests WHERE student_id = ? ORDER BY created_at DESC`;
        params = [id];
    } else if (role === 'tutor') {
        if (type === 'history') {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.tutor_status != 'Pending' ORDER BY r.created_at DESC`;
        } else {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.tutor_status = 'Pending' ORDER BY r.created_at ASC`;
        }
    } else if (role === 'hod') {
        if (type === 'history') {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.hod_status != 'Pending' AND r.tutor_status = 'Approved' ORDER BY r.created_at DESC`;
        } else {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.tutor_status = 'Approved' AND r.hod_status = 'Pending' ORDER BY r.created_at ASC`;
        }
    } else if (role === 'principal') {
        if (type === 'history') {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.principal_status != 'Pending' AND r.hod_status = 'Approved' ORDER BY r.created_at DESC`;
        } else {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.hod_status = 'Approved' AND r.principal_status = 'Pending' ORDER BY r.created_at ASC`;
        }
    } else if (role === 'admin') {
        if (type === 'history') {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.admin_status != 'Pending' AND r.principal_status = 'Approved' ORDER BY r.created_at DESC`;
        } else {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.principal_status = 'Approved' AND r.admin_status = 'Pending' ORDER BY r.created_at ASC`;
        }
    } else if (role === 'coe') {
        // COE sees ONLY exam-related letters after HOD approval
        const examFilter = "(r.letter_type LIKE '%Exam%' OR r.letter_type LIKE '%Hall Ticket%' OR r.letter_type LIKE '%Revaluation%' OR r.letter_type LIKE '%Supplementary%' OR r.letter_type LIKE '%Arrear%')";
        if (type === 'history') {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.coe_status != 'Pending' AND r.hod_status = 'Approved' AND ${examFilter} ORDER BY r.created_at DESC`;
        } else {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.hod_status = 'Approved' AND r.coe_status = 'Pending' AND ${examFilter} ORDER BY r.created_at ASC`;
        }
    } else if (role === 'warden') {
        // Warden sees ONLY outpass letters after Principal approval
        const outpassFilter = "(r.letter_type LIKE '%Outpass%' OR r.letter_type LIKE '%Hostel Outpass%')";
        if (type === 'history') {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.warden_status != 'Pending' AND r.principal_status = 'Approved' AND ${outpassFilter} ORDER BY r.created_at DESC`;
        } else {
            query = `SELECT r.*, u.name, u.register_number FROM requests r JOIN users u ON r.student_id = u.id WHERE r.principal_status = 'Approved' AND r.warden_status = 'Pending' AND ${outpassFilter} ORDER BY r.created_at ASC`;
        }
    }

    db.all(query, params, (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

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
        // For letters not requiring admin, also mark admin_status as Approved
        updateQuery = `UPDATE requests SET principal_status = ?, principal_comment = ? WHERE id = ?`;
    } else if (role === 'admin') {
        updateQuery = `UPDATE requests SET admin_status = ?, admin_comment = ? WHERE id = ?`;
    } else if (role === 'coe') {
        updateQuery = `UPDATE requests SET coe_status = ?, coe_comment = ? WHERE id = ?`;
    } else if (role === 'warden') {
        updateQuery = `UPDATE requests SET warden_status = ?, warden_comment = ? WHERE id = ?`;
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

        // Get request data for notifications
        db.get(`SELECT r.*, u.email, u.name as student_name FROM requests r JOIN users u ON r.student_id = u.id WHERE r.id = ?`, [id], (err, reqData) => {
            if (!err && reqData) {
                // Determine if this is the final approval based on letter type and role
                const needsAdmin = requiresAdminApproval(reqData.letter_type);
                const needsCOE = requiresCOEApproval(reqData.letter_type);
                const needsWarden = requiresWardenApproval(reqData.letter_type);
                
                // Determine final approval based on workflow
                let isFinalApproval = false;
                if (role === 'admin') {
                    isFinalApproval = true; // Admin is always final for admin-required letters
                } else if (role === 'coe' && needsCOE) {
                    isFinalApproval = true; // COE is final for exam letters
                } else if (role === 'warden' && needsWarden) {
                    isFinalApproval = true; // Warden is final for outpass letters
                } else if (role === 'principal' && !needsAdmin && !needsCOE && !needsWarden) {
                    isFinalApproval = true; // Principal is final for standard letters
                }
                
                // If principal approves and admin not required (and not COE/Warden letter), also set admin_status
                if (role === 'principal' && statusValue === 'Approved' && !needsAdmin && !needsCOE && !needsWarden) {
                    db.run(`UPDATE requests SET admin_status = 'Approved' WHERE id = ?`, [id]);
                }
                
                // Always notify student about the update
                const studentSubject = `Letter Request Update - ${reqData.letter_type}`;
                const studentHtml = `
                    <h2>Request Status Update</h2>
                    <p>Hi ${reqData.student_name},</p>
                    <p>Your request for <strong>${reqData.letter_type}</strong> has been <strong style="color: ${statusValue === 'Approved' ? '#16a34a' : '#ef4444'};">${statusValue}</strong> by the <strong>${role.toUpperCase()}</strong>.</p>
                    ${comment ? `<p><strong>Remarks:</strong> ${comment}</p>` : ''}
                    ${statusValue === 'Approved' && isFinalApproval ? '<p style="color: #16a34a; font-weight: bold;">✅ Your letter has been FULLY APPROVED! You can now download it from your dashboard.</p>' : ''}
                    ${statusValue === 'Approved' && !isFinalApproval ? '<p>Your request is now forwarded to the next approver.</p>' : ''}
                    <p>Log in to view the current status of your request.</p>
                    <br>
                    <p>Best regards,<br>College Administration</p>
                `;
                const studentText = `Hi ${reqData.student_name}, Your request for ${reqData.letter_type} has been ${statusValue} by the ${role.toUpperCase()}. ${comment ? 'Remarks: ' + comment : ''}`;
                sendEmail(reqData.email, studentSubject, studentText, studentHtml);
                
                // If approved, notify next approver in chain (if not final approval)
                if (statusValue === 'Approved' && !isFinalApproval) {
                    notifyNextApprover(reqData, role, reqData.student_name);
                }
            }
        });

        res.json({ message: 'Request updated successfully' });
    });
});

module.exports = router;
