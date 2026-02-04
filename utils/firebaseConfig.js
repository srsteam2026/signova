const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

const serviceAccountPath = path.join(__dirname, '..', 'serviceAccountKey.json');

let db;

if (fs.existsSync(serviceAccountPath)) {
    try {
        const serviceAccount = require(serviceAccountPath);
        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount)
        });
        db = admin.firestore();
        console.log("Firebase initialized successfully.");
    } catch (error) {
        console.error("Error initializing Firebase:", error);
    }
} else {
    console.warn("WARNING: serviceAccountKey.json not found or invalid.");
    console.warn("Falling back to MOCK DATABASE (In-Memory). Data will be lost on restart.");
    db = require('./mockDb');
}

// Check for uninitialized db from try/catch block above too
if (!db) {
    console.warn("Firebase initialization failed. Falling back to MOCK DATABASE.");
    db = require('./mockDb');
}

module.exports = { admin, db };
