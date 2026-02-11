const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../database.db');
const db = new sqlite3.Database(dbPath);

const sampleRequests = [
    {
        student_id: 1, // Assuming student ID 1 exists
        student_name: 'John Doe',
        reg_no: '21101001',
        dept: 'Computer Science',
        letter_type: 'Leave Letter',
        subject: 'Sick Leave',
        reason: 'Suffering from fever',
        from_date: '2026-02-12',
        to_date: '2026-02-13',
        tutor_status: 'Pending',
        hod_status: 'Pending',
        principal_status: 'Pending',
        admin_status: 'Pending',
        status: 'Pending'
    },
    {
        student_id: 1,
        student_name: 'John Doe',
        reg_no: '21101001',
        dept: 'Computer Science',
        letter_type: 'On Duty (OD) Letter',
        subject: 'Paper Presentation',
        reason: 'Presenting a paper at National Conference',
        from_date: '2026-02-15',
        to_date: '2026-02-15',
        tutor_status: 'Approved',
        hod_status: 'Pending',
        principal_status: 'Pending',
        admin_status: 'Pending',
        status: 'In Progress'
    }
];

db.serialize(() => {
    const stmt = db.prepare(`INSERT INTO requests (
        student_id, student_name, reg_no, dept, letter_type, 
        subject, reason, from_date, to_date, 
        tutor_status, hod_status, principal_status, admin_status, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

    sampleRequests.forEach(req => {
        stmt.run(
            req.student_id, req.student_name, req.reg_no, req.dept, req.letter_type,
            req.subject, req.reason, req.from_date, req.to_date,
            req.tutor_status, req.hod_status, req.principal_status, req.admin_status, req.status
        );
    });

    stmt.finalize();
    console.log("Seeded 2 sample requests for Tutor/Staff testing.");
});

db.close();
