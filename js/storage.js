// localStorage wrappers: never throw.
const SAVE_KEY = "hjk-save-v1";
const SETTINGS_KEY = "hjk-settings-v1";
const DEFAULT_SETTINGS = { music: 0.6, sfx: 0.8, muted: false };

export function loadSave() {
  try { return localStorage.getItem(SAVE_KEY); } catch { return null; }
}
export function writeSave(str) {
  try { localStorage.setItem(SAVE_KEY, str); return true; } catch { return false; }
}
export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}
export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return { ...DEFAULT_SETTINGS, ...(s && typeof s === "object" ? s : {}) };
  } catch { return { ...DEFAULT_SETTINGS }; }
}
export function writeSettings(obj) {
  // merge so separate writers (audio settings, onboarding flag) never erase each other's keys
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...loadSettings(), ...obj })); } catch { /* ignore */ }
}
