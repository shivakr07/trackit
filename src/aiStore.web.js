// Browsers have no encrypted storage for this, so the key lasts only until the page is closed.
let current = null;

export const loadAi = async () => current;
export const saveAi = async config => { current = config; };
