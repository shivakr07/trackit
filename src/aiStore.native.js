import * as SecureStore from 'expo-secure-store';

const name = 'trackit_ai';

export async function loadAi() {
  const text = await SecureStore.getItemAsync(name);
  return text ? JSON.parse(text) : null;
}

export async function saveAi(config) {
  if (config) await SecureStore.setItemAsync(name, JSON.stringify(config));
  else await SecureStore.deleteItemAsync(name);
}
