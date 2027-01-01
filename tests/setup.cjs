// Runs the app's own code in Node: expo-sqlite is backed by Node's SQLite, in India's time zone.
process.env.TZ = 'Asia/Kolkata';
const Module = require('node:module');
const { DatabaseSync } = require('node:sqlite');

const openDatabaseSync = () => {
  const raw = new DatabaseSync(':memory:');
  return {
    execSync: (sql) => raw.exec(sql),
    runSync: (sql, ...params) => raw.prepare(sql).run(...params),
    getAllSync: (sql, ...params) => raw.prepare(sql).all(...params),
    getFirstSync: (sql, ...params) => raw.prepare(sql).get(...params) ?? null,
    withTransactionSync: (task) => {
      raw.exec('BEGIN');
      try { task(); raw.exec('COMMIT'); } catch (error) { raw.exec('ROLLBACK'); throw error; }
    },
  };
};

const stubs = { 'expo-sqlite': { openDatabaseSync }, 'expo-file-system/legacy': {} };
const load = Module._load;
Module._load = function (request, ...rest) {
  return stubs[request] ?? load.call(this, request, ...rest);
};
