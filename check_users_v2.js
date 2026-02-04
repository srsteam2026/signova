const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');
db.all("SELECT id, name, register_number, email, role FROM users", (err, rows) => {
    if (err) {
        console.error(err);
    } else {
        rows.forEach(r => console.log(`${r.id} | ${r.name} | ${r.register_number} | ${r.email} | ${r.role}`));
    }
    db.close();
});
