const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_FILE = path.join(__dirname, '..', 'data', 'db.json');

// Ensure data folder exists
if (!fs.existsSync(path.dirname(DB_FILE))) {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
}

function generateObjectId() {
  const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const random = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return timestamp + random;
}

class EmbeddedStore {
  constructor() {
    this.data = {
      users: [],
      products: [],
      impersonationSessions: [],
      impersonationAuditLogs: []
    };
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        if (raw.trim()) {
          this.data = JSON.parse(raw);
          if (!this.data.users) this.data.users = [];
          if (!this.data.products) this.data.products = [];
          if (!this.data.impersonationSessions) this.data.impersonationSessions = [];
          if (!this.data.impersonationAuditLogs) this.data.impersonationAuditLogs = [];
        }
      }
    } catch (err) {
      console.warn('[EmbeddedStore] Warning reading db.json:', err.message);
    }
  }

  save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[EmbeddedStore] Error writing db.json:', err.message);
    }
  }

  createProductModel() {
    const store = this;

    class ProductInstance {
      constructor(data) {
        Object.assign(this, data);
        if (!this._id && !this.id) {
          this._id = generateObjectId();
        } else if (!this._id && this.id) {
          this._id = this.id;
        }
        this.id = this._id;
        this.likesCount = Number(this.likesCount) || 0;
        this.salesCount = Number(this.salesCount) || 0;
        this.isFeatured = Boolean(this.isFeatured);
        this.createdAt = this.createdAt ? new Date(this.createdAt) : new Date();
      }

      async save() {
        const existingIdx = store.data.products.findIndex(p => p._id.toString() === this._id.toString());
        const plain = JSON.parse(JSON.stringify(this));
        if (existingIdx >= 0) {
          store.data.products[existingIdx] = plain;
        } else {
          store.data.products.push(plain);
        }
        store.save();
        return this;
      }
    }

    class ProductQuery {
      constructor(itemsPromise) {
        this.promise = Promise.resolve(itemsPromise);
      }

      then(resolve, reject) {
        return this.promise.then(resolve, reject);
      }

      catch(reject) {
        return this.promise.catch(reject);
      }

      sort(sortObj) {
        this.promise = this.promise.then(items => {
          if (!sortObj) return items;
          const sorted = [...items];
          for (const [key, dir] of Object.entries(sortObj)) {
            sorted.sort((a, b) => {
              const valA = a[key] ?? 0;
              const valB = b[key] ?? 0;
              if (valA < valB) return dir === -1 || dir === 'desc' ? 1 : -1;
              if (valA > valB) return dir === -1 || dir === 'desc' ? -1 : 1;
              return 0;
            });
          }
          return sorted;
        });
        return this;
      }

      limit(n) {
        this.promise = this.promise.then(items => items.slice(0, n));
        return this;
      }

      skip(n) {
        this.promise = this.promise.then(items => items.slice(n));
        return this;
      }

      select(fields) {
        return this; // pass through
      }

      populate() {
        return this;
      }

      lean() {
        return this;
      }
    }

    return {
      find(filter = {}) {
        let items = store.data.products.map(p => new ProductInstance(p));
        if (filter.category && filter.category !== 'All') {
          items = items.filter(p => p.category === filter.category);
        }
        if (filter.isFeatured !== undefined) {
          items = items.filter(p => p.isFeatured === Boolean(filter.isFeatured));
        }
        if (filter.$or) {
          items = items.filter(p => {
            return filter.$or.some(clause => {
              for (const [field, query] of Object.entries(clause)) {
                if (query.$regex) {
                  const reg = new RegExp(query.$regex, query.$options || 'i');
                  if (reg.test(p[field] || '')) return true;
                }
              }
              return false;
            });
          });
        }
        if (filter._id && filter._id.$in) {
          const ids = filter._id.$in.map(String);
          items = items.filter(p => ids.includes(p._id.toString()));
        }
        return new ProductQuery(items);
      },

      async findById(id) {
        if (!id) return null;
        const found = store.data.products.find(p => p._id.toString() === id.toString());
        return found ? new ProductInstance(found) : null;
      },

      async findOne(filter = {}) {
        const query = this.find(filter);
        const results = await query;
        return results[0] || null;
      },

      async create(data) {
        const instance = new ProductInstance(data);
        await instance.save();
        return instance;
      },

      async findByIdAndUpdate(id, update, options = {}) {
        const existing = await this.findById(id);
        if (!existing) return null;

        // Support $inc
        if (update.$inc) {
          for (const [k, v] of Object.entries(update.$inc)) {
            existing[k] = (Number(existing[k]) || 0) + Number(v);
          }
          delete update.$inc;
        }

        // Support $set or plain object
        const newFields = update.$set ? update.$set : update;
        Object.assign(existing, newFields);
        await existing.save();
        return existing;
      },

      async findByIdAndDelete(id) {
        const idx = store.data.products.findIndex(p => p._id.toString() === id.toString());
        if (idx === -1) return null;
        const removed = store.data.products.splice(idx, 1)[0];
        store.save();
        return new ProductInstance(removed);
      },

      async countDocuments(filter = {}) {
        const items = await this.find(filter);
        return items.length;
      },

      async deleteMany(filter = {}) {
        store.data.products = [];
        store.save();
        return { deletedCount: 0 };
      },

      async insertMany(docs) {
        const instances = docs.map(d => new ProductInstance(d));
        for (const inst of instances) {
          store.data.products.push(JSON.parse(JSON.stringify(inst)));
        }
        store.save();
        return instances;
      }
    };
  }

  createUserModel() {
    const store = this;

    class UserInstance {
      constructor(data) {
        Object.assign(this, data);
        if (!this._id && !this.id) {
          this._id = generateObjectId();
        } else if (!this._id && this.id) {
          this._id = this.id;
        }
        this.id = this._id;
        this.role = this.role || 'user';
        this.favorites = Array.isArray(this.favorites) ? this.favorites : [];
        this.wishlist = Array.isArray(this.wishlist) ? this.wishlist : [];
        this.cart = Array.isArray(this.cart) ? this.cart : [];
        this.createdAt = this.createdAt ? new Date(this.createdAt) : new Date();
      }

      async matchPassword(enteredPassword) {
        if (!this.password) return false;
        return bcrypt.compare(enteredPassword, this.password);
      }

      toJSON() {
        const obj = { ...this };
        delete obj.password;
        return obj;
      }

      async save() {
        // If password was modified and not yet hashed
        if (this.password && !this.password.startsWith('$2')) {
          const salt = await bcrypt.genSalt(10);
          this.password = await bcrypt.hash(this.password, salt);
        }
        const existingIdx = store.data.users.findIndex(u => u._id.toString() === this._id.toString());
        // Save raw object with password to storage
        const plain = {
          _id: this._id,
          id: this.id,
          name: this.name,
          email: this.email,
          password: this.password,
          role: this.role || 'user',
          favorites: Array.isArray(this.favorites) ? this.favorites : [],
          wishlist: Array.isArray(this.wishlist) ? this.wishlist : [],
          cart: Array.isArray(this.cart) ? this.cart : [],
          createdAt: this.createdAt
        };

        if (existingIdx >= 0) {
          store.data.users[existingIdx] = plain;
        } else {
          store.data.users.push(plain);
        }
        store.save();
        return this;
      }
    }

    class UserQuery {
      constructor(itemsPromise) {
        this.promise = Promise.resolve(itemsPromise);
        this._populateFields = [];
      }

      then(resolve, reject) {
        return this.promise.then(async items => {
          if (Array.isArray(items)) {
            for (const item of items) {
              await this._applyPopulate(item);
            }
          } else if (items) {
            await this._applyPopulate(items);
          }
          return items;
        }).then(resolve, reject);
      }

      catch(reject) {
        return this.promise.catch(reject);
      }

      select(fields) {
        return this;
      }

      populate(path) {
        this._populateFields.push(path);
        return this;
      }

      async _applyPopulate(user) {
        if (!user) return;
        for (const field of this._populateFields) {
          if (Array.isArray(user[field])) {
            const populated = [];
            for (const rawId of user[field]) {
              const idStr = (typeof rawId === 'object' && rawId._id) ? rawId._id.toString() : rawId.toString();
              const prod = store.data.products.find(p => p._id.toString() === idStr);
              if (prod) {
                populated.push(prod);
              }
            }
            user[field] = populated;
          }
        }
      }

      sort(sortObj) {
        this.promise = this.promise.then(items => {
          if (!sortObj || !Array.isArray(items)) return items;
          const sorted = [...items];
          for (const [key, dir] of Object.entries(sortObj)) {
            sorted.sort((a, b) => {
              const valA = a[key] ?? 0;
              const valB = b[key] ?? 0;
              if (valA < valB) return dir === -1 || dir === 'desc' ? 1 : -1;
              if (valA > valB) return dir === -1 || dir === 'desc' ? -1 : 1;
              return 0;
            });
          }
          return sorted;
        });
        return this;
      }
    }

    return {
      find(filter = {}) {
        let items = store.data.users.map(u => new UserInstance(u));
        if (filter.role) {
          items = items.filter(u => u.role === filter.role);
        }
        if (filter.$or) {
          items = items.filter(u => {
            return filter.$or.some(clause => {
              for (const [field, query] of Object.entries(clause)) {
                if (query.$regex) {
                  const reg = new RegExp(query.$regex, query.$options || 'i');
                  if (reg.test(u[field] || '')) return true;
                }
              }
              return false;
            });
          });
        }
        return new UserQuery(items);
      },

      findById(id) {
        if (!id) return new UserQuery(null);
        const found = store.data.users.find(u => u._id.toString() === id.toString());
        return new UserQuery(found ? new UserInstance(found) : null);
      },

      findOne(filter = {}) {
        let items = store.data.users.map(u => new UserInstance(u));
        if (filter.email) {
          items = items.filter(u => u.email.toLowerCase() === filter.email.toLowerCase());
        }
        if (filter._id) {
          items = items.filter(u => u._id.toString() === filter._id.toString());
        }
        return new UserQuery(items[0] || null);
      },

      async create(data) {
        const instance = new UserInstance(data);
        await instance.save();
        return instance;
      },

      async findByIdAndUpdate(id, update, options = {}) {
        const existing = await this.findById(id);
        if (!existing) return null;

        // Support $addToSet, $pull, $set
        if (update.$addToSet) {
          for (const [field, val] of Object.entries(update.$addToSet)) {
            existing[field] = existing[field] || [];
            const valStr = (val._id || val).toString();
            const exists = existing[field].some(item => (item._id || item).toString() === valStr);
            if (!exists) {
              existing[field].push(val);
            }
          }
          delete update.$addToSet;
        }

        if (update.$pull) {
          for (const [field, val] of Object.entries(update.$pull)) {
            existing[field] = existing[field] || [];
            const valStr = (val._id || val).toString();
            existing[field] = existing[field].filter(item => (item._id || item).toString() !== valStr);
          }
          delete update.$pull;
        }

        const newFields = update.$set ? update.$set : update;
        Object.assign(existing, newFields);
        await existing.save();
        return existing;
      },

      async findByIdAndDelete(id) {
        const idx = store.data.users.findIndex(u => u._id.toString() === id.toString());
        if (idx === -1) return null;
        const removed = store.data.users.splice(idx, 1)[0];
        store.save();
        return new UserInstance(removed);
      },

      async countDocuments(filter = {}) {
        const items = await this.find(filter);
        return items.length;
      },

      async deleteMany(filter = {}) {
        store.data.users = [];
        store.save();
        return { deletedCount: 0 };
      }
    };
  }

  createImpersonationSessionModel() {
    const store = this;

    class SessionInstance {
      constructor(data) {
        Object.assign(this, data);
        if (!this._id && !this.id) {
          this._id = generateObjectId();
        } else if (!this._id && this.id) {
          this._id = this.id;
        }
        this.id = this._id;
        this.status = this.status || 'active';
        this.readOnly = this.readOnly !== undefined ? Boolean(this.readOnly) : true;
        this.startedAt = this.startedAt ? new Date(this.startedAt) : new Date();
        this.expiresAt = this.expiresAt ? new Date(this.expiresAt) : new Date(Date.now() + 15 * 60 * 1000);
      }

      async save() {
        const idx = store.data.impersonationSessions.findIndex(
          (s) => s._id.toString() === this._id.toString()
        );
        const plain = JSON.parse(JSON.stringify(this));
        if (idx >= 0) {
          store.data.impersonationSessions[idx] = plain;
        } else {
          store.data.impersonationSessions.push(plain);
        }
        store.save();
        return this;
      }
    }

    function matchFilter(item, filter = {}) {
      for (const [k, v] of Object.entries(filter)) {
        if (k === '_id' || k === 'adminId' || k === 'targetUserId') {
          if (String(item[k]) !== String(v)) return false;
        } else if (item[k] !== v) {
          return false;
        }
      }
      return true;
    }

    return {
      async create(data) {
        const inst = new SessionInstance(data);
        await inst.save();
        return inst;
      },

      async findById(id) {
        if (!id) return null;
        const found = store.data.impersonationSessions.find(
          (s) => s._id.toString() === id.toString()
        );
        return found ? new SessionInstance(found) : null;
      },

      async findOne(filter = {}) {
        const found = store.data.impersonationSessions.find((s) => matchFilter(s, filter));
        return found ? new SessionInstance(found) : null;
      },

      async find(filter = {}) {
        return store.data.impersonationSessions
          .filter((s) => matchFilter(s, filter))
          .map((s) => new SessionInstance(s));
      },

      async findByIdAndUpdate(id, update = {}) {
        const existing = await this.findById(id);
        if (!existing) return null;
        const fields = update.$set ? update.$set : update;
        Object.assign(existing, fields);
        await existing.save();
        return existing;
      },

      async updateMany(filter = {}, update = {}) {
        const fields = update.$set ? update.$set : update;
        let modified = 0;
        for (const item of store.data.impersonationSessions) {
          if (matchFilter(item, filter)) {
            Object.assign(item, fields);
            modified += 1;
          }
        }
        if (modified > 0) store.save();
        return { modifiedCount: modified };
      }
    };
  }

  createImpersonationAuditLogModel() {
    const store = this;

    class AuditQuery {
      constructor(itemsPromise) {
        this.promise = Promise.resolve(itemsPromise);
      }
      then(resolve, reject) {
        return this.promise.then(resolve, reject);
      }
      catch(reject) {
        return this.promise.catch(reject);
      }
      sort(sortObj) {
        this.promise = this.promise.then((items) => {
          if (!sortObj) return items;
          const sorted = [...items];
          for (const [key, dir] of Object.entries(sortObj)) {
            sorted.sort((a, b) => {
              const valA = a[key] ?? 0;
              const valB = b[key] ?? 0;
              if (valA < valB) return dir === -1 || dir === 'desc' ? 1 : -1;
              if (valA > valB) return dir === -1 || dir === 'desc' ? -1 : 1;
              return 0;
            });
          }
          return sorted;
        });
        return this;
      }
      limit(n) {
        this.promise = this.promise.then((items) => items.slice(0, n));
        return this;
      }
    }

    // Append-only: intentionally exposes only create, find, and countDocuments (no update or delete).
    return {
      async create(data) {
        const entry = {
          _id: generateObjectId(),
          ...data,
          createdAt: data.createdAt ? new Date(data.createdAt).toISOString() : new Date().toISOString()
        };
        store.data.impersonationAuditLogs.push(JSON.parse(JSON.stringify(entry)));
        store.save();
        return entry;
      },

      find(filter = {}) {
        const items = store.data.impersonationAuditLogs.filter((entry) => {
          for (const [k, v] of Object.entries(filter)) {
            if (String(entry[k]) !== String(v)) return false;
          }
          return true;
        });
        return new AuditQuery(items);
      },

      async countDocuments(filter = {}) {
        const items = await this.find(filter);
        return items.length;
      }
    };
  }
}

const embeddedStoreInstance = new EmbeddedStore();
module.exports = embeddedStoreInstance;
