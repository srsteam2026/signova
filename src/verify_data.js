const db = require('./db');

const requests = [
    {
        student_id: 1, // Assumptions: ID 1 exists (Student One)
        letter_type: 'Bonafide Certificate Letter',
        subject: 'Request for Bonafide Certificate',
        reason: 'Scholarship Application',
        from_date: '2023-10-25',
        to_date: '2023-10-25',
        tutor_status: 'Pending'
    },
    {
        student_id: 1,
        letter_type: 'Leave Letter',
        subject: 'Request for Leave',
        reason: 'Personal Function',
        from_date: '2023-11-01',
        to_date: '2023-11-02',
        tutor_status: 'Pending'
    },
    {
        student_id: 1,
        letter_type: 'On Duty (OD) Letter',
        subject: 'Request for OD',
        reason: 'Symposium Participation',
        from_date: '2023-11-05',
        to_date: '2023-11-05',
        tutor_status: 'Pending'
    }
];

const seedRequests = () => {
    console.log("Seeding requests...");
    requests.forEach(req => {
        db.run(`INSERT INTO requests (student_id, letter_type, subject, reason, from_date, to_date, tutor_status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [req.student_id, req.letter_type, req.subject, req.reason, req.from_date, req.to_date, req.tutor_status],
            (err) => {
                if (err) {
                    console.error("Error inserting request:", err.message);
                } else {
                    console.log(`Inserted request: ${req.letter_type}`);
                }
            });
    });

    // Check specific count
    setTimeout(() => {
        db.all("SELECT * FROM requests", [], (err, rows) => {
            if (err) throw err;
            console.log(`Total requests in DB: ${rows.length}`);
            rows.forEach(row => {
                console.log(`ID: ${row.id}, Type: ${row.letter_type}, Tutor Status: ${row.tutor_status}`);
            });
        });
    }, 1000);
};

seedRequests();
