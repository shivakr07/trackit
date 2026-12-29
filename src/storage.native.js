import { openDatabaseSync } from 'expo-sqlite';
import schema from './schema.json';
import { createSqliteStore } from './persistence.js';

let store;
function getStore() {
  if (!store) {
    const database = openDatabaseSync('trackit.db');
    database.execSync('PRAGMA foreign_keys = ON;');
    database.execSync(schema);
    store = createSqliteStore(database);
  }
  return store;
}
export const loadData = () => getStore().load();
export const saveData = data => getStore().save(data);