const { db } = require('../utils/firebaseConfig');

const collection = db ? db.collection('requests') : null;

module.exports = {
    find: async (query) => {
        if (!collection) throw new Error("Database not initialized");

        let queryRef = collection;

        // Simple equality matches
        for (const [key, value] of Object.entries(query)) {
            queryRef = queryRef.where(key, '==', value);
        }

        const snapshot = await queryRef.get();
        if (snapshot.empty) return [];

        return snapshot.docs.map(doc => ({ _id: doc.id, ...doc.data() }));
    },

    findOne: async (query) => {
        if (!collection) throw new Error("Database not initialized");

        let queryRef = collection;
        // Handle _id specifically if mixed (though usually findOne uses other fields)
        if (query._id) {
            const doc = await collection.doc(query._id).get();
            return doc.exists ? { _id: doc.id, ...doc.data() } : null;
        }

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

    create: async (data) => {
        if (!collection) throw new Error("Database not initialized");
        const docData = { ...data, submission_date: new Date().toISOString(), status: 'Pending' };
        const res = await collection.add(docData);
        return { _id: res.id, ...docData };
    },

    update: async (id, updateData) => {
        if (!collection) throw new Error("Database not initialized");
        await collection.doc(id).update(updateData);
        return { _id: id, ...updateData }; // pseudo return
    }
};
