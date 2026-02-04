
class MockQuery {
    constructor(data) {
        this.data = data;
    }

    where(field, operator, value) {
        if (operator === '==') {
            return new MockQuery(this.data.filter(doc => doc[field] === value));
        }
        return this;
    }

    limit(n) {
        return new MockQuery(this.data.slice(0, n));
    }

    async get() {
        return {
            empty: this.data.length === 0,
            docs: this.data.map(doc => ({
                id: doc._id,
                data: () => doc,
                exists: true
            }))
        };
    }
}

class MockCollection {
    constructor(name) {
        this.name = name;
        this.store = []; // Array of objects
    }

    doc(id) {
        return {
            get: async () => {
                const found = this.store.find(d => d._id === id);
                return {
                    exists: !!found,
                    id: id,
                    data: () => found
                };
            },
            set: async (data, options) => {
                const idx = this.store.findIndex(d => d._id === id);
                if (idx >= 0) {
                     if (options && options.merge) {
                         this.store[idx] = { ...this.store[idx], ...data };
                     } else {
                         this.store[idx] = { _id: id, ...data };
                     }
                } else {
                    this.store.push({ _id: id, ...data });
                }
            },
            update: async (data) => {
                 const idx = this.store.findIndex(d => d._id === id);
                 if (idx >= 0) {
                     this.store[idx] = { ...this.store[idx], ...data };
                 } else {
                     throw new Error('Document not found');
                 }
            }
        };
    }

    async add(data) {
        const id = 'mock_id_' + Date.now() + Math.random().toString(36).substr(2, 9);
        this.store.push({ _id: id, ...data });
        return { id: id };
    }

    where(field, operator, value) {
         return new MockQuery(this.store).where(field, operator, value);
    }
    
    async get() {
        return new MockQuery(this.store).get();
    }
}

class MockFirestore {
    constructor() {
        this.collections = {};
        console.log("MockFirestore initialized. Data is in-memory only.");
    }

    collection(name) {
        if (!this.collections[name]) {
            this.collections[name] = new MockCollection(name);
        }
        return this.collections[name];
    }
}

module.exports = new MockFirestore();
