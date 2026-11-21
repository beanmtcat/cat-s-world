export const LIGHTS_STORAGE_KEY = 'mmcat-lights-on';
export const THEME_COLOR_LIGHT = '#eef6fb';
export const THEME_COLOR_DARK = '#0b1622';

export function parseLightsValue(value) {
  return value === '1' || value === 'true';
}

function resolveStorage(storage) {
  if (storage !== undefined) return storage;
  return typeof window !== 'undefined' ? window.localStorage : null;
}

export function readLightsOn(storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return false;
    return parseLightsValue(target.getItem(LIGHTS_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function writeLightsOn(lightsOn, storage) {
  try {
    const target = resolveStorage(storage);
    if (!target) return;
    target.setItem(LIGHTS_STORAGE_KEY, lightsOn ? '1' : '0');
  } catch {
    // Storage may be unavailable (private mode); theme falls back to in-memory state.
  }
}

export function applyThemeToDocument(lightsOn, doc) {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : null);
  if (!targetDoc) return;
  const theme = lightsOn ? 'light' : 'dark';
  const root = targetDoc.documentElement;
  if (root) {
    root.setAttribute('data-theme', theme);
    if (root.style) root.style.colorScheme = theme;
  }
  const themeColor = targetDoc.querySelector?.('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.content = lightsOn ? THEME_COLOR_LIGHT : THEME_COLOR_DARK;
  }
}

export function resolveLightsFromStorageEvent(event, storage) {
  if (!event) return null;
  if (event.key === LIGHTS_STORAGE_KEY) {
    return parseLightsValue(event.newValue);
  }
  if (event.key === null) {
    return readLightsOn(storage);
  }
  return null;
}
