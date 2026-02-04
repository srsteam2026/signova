const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Database file path
const dbPath = path.resolve(__dirname, '../database.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database ' + dbPath + ': ' + err.message);
    } else {
        console.log('Connected to the SQLite database.');
    }
});

// Serialize commands to ensure sequential execution
db.serialize(() => {
    // Enable foreign keys
    db.run("PRAGMA foreign_keys = ON");

    // Create Users Table
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        register_number TEXT UNIQUE,
        department TEXT DEFAULT 'Computer Science',
        dob TEXT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('student', 'tutor', 'hod', 'principal', 'admin'))
    )`, (err) => {
        if (err) {
            console.error("Error creating users table:", err.message);
        } else {
            console.log("Users table ready.");
        }
    });

    db.run(`CREATE TABLE IF NOT EXISTS requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER NOT NULL,
        letter_type TEXT NOT NULL,
        subject TEXT,
        reason TEXT NOT NULL,
        from_date TEXT,
        to_date TEXT,
        tutor_status TEXT DEFAULT 'Pending',
        hod_status TEXT DEFAULT 'Pending',
        principal_status TEXT DEFAULT 'Pending',
        admin_status TEXT DEFAULT 'Pending',
        tutor_comment TEXT,
        hod_comment TEXT,
        principal_comment TEXT,
        admin_comment TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
    )`, (err) => {
        if (err) {
            console.error("Error creating requests table:", err.message);
        } else {
            console.log("Requests table ready.");
            // Manual migration check for existing tables
            db.all("PRAGMA table_info(requests)", (err, rows) => {
                if (!err && rows && !rows.some(r => r.name === 'subject')) {
                    db.run("ALTER TABLE requests ADD COLUMN subject TEXT");
                }
            });
        }
    });

    // Seed Admin User (if not exists)
    // We will handle seeding in a separate step or here if needed, but keeping it simple for now.
});

module.exports = db;
