const mongoose = require('mongoose');
const MONGO_URI = 'mongodb://localhost:27017/college_signature_db';

console.log('Attempting to connect to MongoDB...');
mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 })
    .then(() => {
        console.log('SUCCESS: MongoDB is connected.');
        process.exit(0);
    })
    .catch(err => {
        console.error('FAILURE: Could not connect to MongoDB.');
        console.error('Error details:', err.message);
        process.exit(1);
    });
