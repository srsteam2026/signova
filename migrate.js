const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

console.log('Running migration...');

db.serialize(() => {
    // Check if subject column exists
    db.all("PRAGMA table_info(requests)", (err, rows) => {
        if (err) {
            console.error(err);
            process.exit(1);
        }

        const hasSubject = rows.some(row => row.name === 'subject');

        if (!hasSubject) {
            console.log('Adding subject column to requests table...');
            db.run("ALTER TABLE requests ADD COLUMN subject TEXT", (err) => {
                if (err) {
                    console.error('Error adding column:', err.message);
                } else {
                    console.log('Column added successfully.');
                }
                db.close();
            });
        } else {
            console.log('Subject column already exists.');
            db.close();
        }
    });
});
