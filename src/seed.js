const db = require('./db');
const bcrypt = require('bcrypt');

const users = [
    {
        name: 'Student One',
        register_number: 'REG001',
        department: 'Computer Science',
        dob: '2000-01-01',
        email: 'student@college.edu',
        password: 'password123',
        role: 'student'
    },
    {
        name: 'Tutor One',
        register_number: 'TUT001',
        department: 'Computer Science',
        dob: '1990-01-01',
        email: 'tutor@college.edu',
        password: 'password123',
        role: 'tutor'
    },
    {
        name: 'HOD One',
        register_number: 'HOD001',
        department: 'Computer Science',
        dob: '1980-01-01',
        email: 'hod@college.edu',
        password: 'password123',
        role: 'hod'
    },
    {
        name: 'Dr. Principal',
        register_number: 'PRI001',
        department: 'Administration',
        dob: '1965-01-01',
        email: 'principal@college.edu',
        password: 'password123',
        role: 'principal'
    },
    {
        name: 'Admin User',
        register_number: 'ADM001',
        department: 'Administration',
        dob: '1970-01-01',
        email: 'admin@college.edu',
        password: 'password123',
        role: 'admin'
    },
    {
        name: 'Controller of Examinations',
        register_number: 'COE001',
        department: 'Examination Cell',
        dob: '1975-01-01',
        email: 'coe@college.edu',
        password: 'password123',
        role: 'coe'
    },
    {
        name: 'Hostel Warden',
        register_number: 'WDN001',
        department: 'Hostel Administration',
        dob: '1978-01-01',
        email: 'warden@college.edu',
        password: 'password123',
        role: 'warden'
    }
];

const seedUsers = async () => {
    // Wait a bit for db to initialize if running immediately
    setTimeout(async () => {
        for (const user of users) {
            try {
                const hashedPassword = await bcrypt.hash(user.password, 10);
                db.run(`INSERT OR IGNORE INTO users (name, register_number, department, dob, email, password, role) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [user.name, user.register_number, user.department, user.dob, user.email, hashedPassword, user.role],
                    (err) => {
                        if (err) {
                            console.error(`Error inserting ${user.name}:`, err.message);
                        } else {
                            console.log(`Seeded/Checked ${user.name}`);
                        }
                    });
            } catch (error) {
                console.error("Error hashing password:", error);
            }
        }

        // Seed sample requests after users
        setTimeout(() => {
            seedRequests();
        }, 2000);
    }, 1000);
};

const seedRequests = () => {
    // Get student ID first
    db.get(`SELECT id FROM users WHERE register_number = 'REG001'`, (err, student) => {
        if (err || !student) {
            console.error('Could not find student for seeding requests');
            return;
        }

        const requests = [
            {
                student_id: student.id,
                letter_type: 'Leave Letter',
                subject: 'Medical Leave Request',
                reason: 'Fever and cold symptoms',
                from_date: '2026-02-15',
                to_date: '2026-02-17',
                tutor_status: 'Pending',
                hod_status: 'Pending',
                principal_status: 'Pending',
                admin_status: 'Pending'
            },
            {
                student_id: student.id,
                letter_type: 'Bonafide Certificate Letter',
                subject: 'Scholarship Application',
                reason: 'Required for scholarship application',
                from_date: '2026-02-10',
                to_date: '2026-02-10',
                tutor_status: 'Pending',
                hod_status: 'Pending',
                principal_status: 'Pending',
                admin_status: 'Pending'
            },
            {
                student_id: student.id,
                letter_type: 'On Duty (OD) Letter',
                subject: 'Hackathon Participation',
                reason: 'Participating in college-level hackathon',
                from_date: '2026-02-20',
                to_date: '2026-02-21',
                tutor_status: 'Approved',
                tutor_comment: 'Best of luck!',
                hod_status: 'Pending',
                principal_status: 'Pending',
                admin_status: 'Pending'
            }
        ];

        requests.forEach((req, index) => {
            db.run(`INSERT INTO requests (student_id, letter_type, subject, reason, from_date, to_date, tutor_status, tutor_comment, hod_status, principal_status, admin_status) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [req.student_id, req.letter_type, req.subject, req.reason, req.from_date, req.to_date,
                 req.tutor_status, req.tutor_comment || null, req.hod_status, req.principal_status, req.admin_status],
                (err) => {
                    if (err) {
                        console.error(`Error inserting request ${index + 1}:`, err.message);
                    } else {
                        console.log(`Seeded request: ${req.letter_type}`);
                    }
                });
        });
    });
};

seedUsers();
