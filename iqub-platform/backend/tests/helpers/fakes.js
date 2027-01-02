const mongoose = require('mongoose');

const oid = () => new mongoose.Types.ObjectId();

function isObjectId(value) {
  return Boolean(value) && value._bsontype === 'ObjectId';
}

function matches(doc, filter) {
  return Object.entries(filter).every(([key, condition]) => {
    const value = doc[key];

    if (condition === null) return value === null || value === undefined;

    const isOperatorObject =
      typeof condition === 'object' &&
      !(condition instanceof Date) &&
      !isObjectId(condition);

    if (!isOperatorObject) return String(value) === String(condition);

    return Object.entries(condition).every(([op, arg]) => {
      if (op === '$in') return arg.map(String).includes(String(value));
      if (op === '$lte') return value <= arg;
      if (op === '$gte') return value >= arg;
      throw new Error(`Fake model does not support ${op}`);
    });
  });
}

function applyUpdate(doc, update) {
  Object.assign(doc, update.$set);
  for (const [key, amount] of Object.entries(update.$inc || {})) {
    doc[key] = (doc[key] || 0) + amount;
  }
}

function query(run) {
  const state = { sort: null, skip: 0, limit: Infinity };
  const q = {
    sort(spec) {
      state.sort = spec;
      return q;
    },
    skip(n) {
      state.skip = n;
      return q;
    },
    limit(n) {
      state.limit = n;
      return q;
    },
    lean: () => q,
    session: () => q,
    exec: () => Promise.resolve(run(state)),
    then: (resolve, reject) =>
      Promise.resolve(run(state)).then(resolve, reject),
  };
  return q;
}

/** Tiny in-memory stand-in for a Mongoose model (no database needed). */
function createFakeModel({ unique = [], failCreateWhen = null } = {}) {
  const store = [];
  let clock = Date.now();

  const model = {
    store,
    seed(doc) {
      const stored = {
        _id: oid(),
        createdAt: new Date(clock++),
        ...doc,
      };
      store.push(stored);
      return stored;
    },
    async create(input) {
      const list = Array.isArray(input) ? input : [input];
      const created = list.map((doc) => {
        if (failCreateWhen && failCreateWhen(doc)) {
          throw new Error('simulated create failure');
        }
        for (const keys of unique) {
          const values = keys.map((k) => doc[k]);
          if (values.some((v) => v === undefined)) continue;
          const clash = store.find((existing) =>
            keys.every((k) => String(existing[k]) === String(doc[k])),
          );
          if (clash) {
            throw Object.assign(new Error('E11000 duplicate key'), {
              code: 11000,
            });
          }
        }
        return model.seed(doc);
      });
      return Array.isArray(input) ? created : created[0];
    },
    findOne: (filter) =>
      query(() => store.find((doc) => matches(doc, filter)) || null),
    findById: (id) =>
      query(() => store.find((doc) => String(doc._id) === String(id)) || null),
    find: (filter = {}) =>
      query(({ sort, skip, limit }) => {
        let rows = store.filter((doc) => matches(doc, filter));
        if (sort) {
          const [[field, dir]] = Object.entries(sort);
          rows = [...rows].sort((a, b) =>
            a[field] < b[field] ? -dir : a[field] > b[field] ? dir : 0,
          );
        }
        return rows.slice(skip, skip + limit);
      }),
    findOneAndUpdate: (filter, update, options = {}) =>
      query(() => {
        let doc = store.find((d) => matches(d, filter));
        const wantsAfter = options.new || options.returnDocument === 'after';

        if (!doc) {
          if (!options.upsert) return null;
          const base = {};
          for (const [key, value] of Object.entries(filter)) {
            if (typeof value !== 'object' || isObjectId(value))
              base[key] = value;
          }
          doc = model.seed(base);
          const fresh = { ...doc };
          applyUpdate(doc, update);
          return wantsAfter ? doc : fresh;
        }

        const before = { ...doc };
        applyUpdate(doc, update);
        return wantsAfter ? doc : before;
      }),
    countDocuments: async (filter = {}) =>
      store.filter((doc) => matches(doc, filter)).length,
    aggregate: async () => [],
    snapshot: () => store.map((doc) => ({ ...doc })),
    restore(snapshot) {
      store.length = 0;
      store.push(...snapshot);
    },
  };

  return model;
}

/** Fake transaction: if the work throws, every model is rolled back. */
function createFakeTransaction(models) {
  return async function runInTransaction(work) {
    const snapshots = models.map((m) => m.snapshot());
    try {
      return await work({ fake: true });
    } catch (err) {
      models.forEach((m, i) => m.restore(snapshots[i]));
      throw err;
    }
  };
}

module.exports = {
  oid,
  createFakeModel,
  createFakeTransaction,
};
