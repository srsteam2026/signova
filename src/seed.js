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
    }, 1000);
};

seedUsers();
