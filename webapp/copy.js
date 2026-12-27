// Copies lines between two SQLite files with the same tables. Files that people upload have been checked by dbtool.js.
const names = (db, schema, t) => db.prepare(`PRAGMA ${schema}.table_info(${t})`).all().map(c => c.name);
// The columns both files know. `without` are left out.
export const shared = (db, t, without = []) => { const theirs = new Set(names(db, 'src', t)); return names(db, 'main', t).filter(c => theirs.has(c) && !without.includes(c)); };
export function attach(db, path) { db.prepare('ATTACH ? AS src').run(path); return () => db.exec('DETACH src'); }

// Replaces the content of the tables, all or nothing. Tables that others refer to come first in the list.
export function replaceTables(db, path, tables, also = () => {}) {
  const detach = attach(db, path); db.exec('PRAGMA foreign_keys = OFF'); // the file was checked as a whole; asking for every line takes many times longer
  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      also();
      for (const t of tables.toReversed()) db.exec(`DELETE FROM ${t}`);
      for (const t of tables) { const c = shared(db, t).join(', '); if (c) db.exec(`INSERT INTO ${t} (${c}) SELECT ${c} FROM src.${t}`); }
      db.exec('COMMIT');
    } catch (e) { if (db.isTransaction) db.exec('ROLLBACK'); throw e; } // after some errors SQLite has already done it
  } finally { db.exec('PRAGMA foreign_keys = ON'); detach(); }
}
