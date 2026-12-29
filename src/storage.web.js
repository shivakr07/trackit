import { emptyData, readSaved } from './persistence.js';
import { validateBackup } from './domain.js';

const key = 'trackit-recovered-v1';
export function loadData() {
  const text = localStorage.getItem(key);
  return text ? readSaved(JSON.parse(text)) : emptyData();
}
export function saveData(data) {
  validateBackup(data);
  localStorage.setItem(key, JSON.stringify(data));
}