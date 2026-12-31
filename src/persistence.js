import { validateBackup } from './domain.js';

export const emptyData = () => ({
  format: 'trackit-recovered-v1', transactions: [], goals: [], deposits: [], buckets: [], wants: [], loans: [], family: [], queue: [], seen: [],
  settings: { displayName: '', monthlyIncome: 0, onboardingDone: false, allocations: { essentials: 50, fun: 20, goals: 20, savings: 10 } },
});

export const readSaved = value => ({ ...emptyData(), ...validateBackup(value) });

const columns = {
  transactions: ['id', 'amount', 'type', 'merchant_name', 'category_id', 'category_name', 'category_icon', 'payment_mode', 'bucket_id', 'transaction_date', 'sms_hash', 'synced'],
  goals: ['id', 'name', 'target_amount', 'saved_amount', 'monthly_amount', 'target_date', 'icon', 'status'],
  goal_deposits: ['id', 'goal_id', 'amount', 'source', 'deposited_at'],
  buckets: ['id', 'name', 'type', 'allocated_amount', 'spent_amount', 'month', 'year'],
};

export function createSqliteStore(database) {
  return {
    load() {
      const saved = database.getFirstSync('SELECT value FROM user_settings WHERE key = ?', ['recovery_state']);
      return saved ? readSaved(JSON.parse(saved.value)) : emptyData();
    },
    save(data) {
      validateBackup(data);
      database.withTransactionSync(() => {
        for (const table of ['goal_deposits', 'goals', 'transactions', 'buckets']) database.runSync(`DELETE FROM ${table}`);
        for (const [table, fields] of Object.entries(columns)) {
          const records = table === 'goal_deposits' ? data.deposits : data[table];
          for (const record of records) {
            database.runSync(`INSERT INTO ${table} (${fields.join(',')}) VALUES (${fields.map(() => '?').join(',')})`, fields.map(field => record[field] ?? null));
          }
        }
        database.runSync('INSERT OR REPLACE INTO user_settings (key, value) VALUES (?, ?)', ['recovery_state', JSON.stringify(data)]);
      });
    },
  };
}