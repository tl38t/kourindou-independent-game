// Version 2 begins the real item/customer loop. Keep the old prototype save untouched.
export const SAVE_KEY = 'kourindou-demo-save-v2';

export function readSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const save = JSON.parse(raw);
    if (save.version !== 2 || !Array.isArray(save.items) || save.items.length === 0) return null;
    return save;
  } catch {
    return null;
  }
}
