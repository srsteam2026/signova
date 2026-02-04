const { db } = require('../utils/firebaseConfig');
const bcrypt = require('bcrypt');

const collection = db ? db.collection('users') : null;

module.exports = {
    findOne: async (query) => {
        if (!collection) throw new Error("Database not initialized");

        // Firestore doesn't accept general object query, we need to parse it
        // query is likely { username: 'abc' } or { _id: 'xyz' }

        let queryRef = collection;

        // Handle _id separately if passed
        if (query._id) {
            const doc = await collection.doc(query._id).get();
            if (!doc.exists) return null;
            return { _id: doc.id, ...doc.data() };
        }

        // Handle other fields
        for (const [key, value] of Object.entries(query)) {
            queryRef = queryRef.where(key, '==', value);
        }

        const snapshot = await queryRef.limit(1).get();
        if (snapshot.empty) return null;

        const doc = snapshot.docs[0];
        return { _id: doc.id, ...doc.data() };
    },

    findById: async (id) => {
        if (!collection) throw new Error("Database not initialized");
        const doc = await collection.doc(id).get();
        if (!doc.exists) return null;
        return { _id: doc.id, ...doc.data() };
    },

    create: async (userData) => {
        if (!collection) throw new Error("Database not initialized");

        if (userData.password) {
            userData.password = await bcrypt.hash(userData.password, 10);
        }

        // Check for existing username manually because Firestore doesn't enforce unique indexes easily
        const existing = await collection.where('username', '==', userData.username).get();
        if (!existing.empty) {
            throw new Error('Username already exists');
        }

        const res = await collection.add(userData);
        return { _id: res.id, ...userData };
    }
};
