const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    console.log("Clearing requests table...");
    db.run("DELETE FROM requests", (err) => {
        if (err) {
            console.error("Error clearing requests:", err.message);
        } else {
            console.log("All requests deleted successfully.");
        }
    });

    // Reset Auto Increment Sequence
    db.run("DELETE FROM sqlite_sequence WHERE name='requests'", (err) => {
        if (!err) console.log("Auto-increment reset.");
    });
});

db.close(() => {
    console.log("Database connection closed.");
});
