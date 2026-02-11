const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, '../database.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    db.run("DELETE FROM requests", function (err) {
        if (err) {
            console.error("Error clearing requests:", err.message);
        } else {
            console.log(`Deleted ${this.changes} rows from requests table.`);
        }
    });
});

db.close();
