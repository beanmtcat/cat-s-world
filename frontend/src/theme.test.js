import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LIGHTS_STORAGE_KEY,
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
  applyThemeToDocument,
  readLightsOn,
  resolveLightsFromStorageEvent,
  writeLightsOn,
} from './theme.js';

function createMockDocument(initialTheme) {
  const attrs = new Map();
  if (initialTheme) attrs.set('data-theme', initialTheme);
  const meta = { content: '' };
  return {
    documentElement: {
      style: { colorScheme: '' },
      setAttribute(name, value) {
        attrs.set(name, String(value));
      },
      getAttribute(name) {
        return attrs.get(name) ?? null;
      },
    },
    querySelector(selector) {
      return selector === 'meta[name="theme-color"]' ? meta : null;
    },
    meta,
  };
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

test('switching from light boot state to dark clears html[data-theme=light] to dark and updates theme-color', () => {
  // Regression for the light-bg + light-text bug: boot script leaves data-theme="light",
  // and turning lights off must explicitly overwrite it to "dark".
  const doc = createMockDocument('light');
  applyThemeToDocument(false, doc);

  assert.equal(doc.documentElement.getAttribute('data-theme'), 'dark');
  assert.equal(doc.documentElement.style.colorScheme, 'dark');
  assert.equal(doc.meta.content, THEME_COLOR_DARK);

  applyThemeToDocument(true, doc);
  assert.equal(doc.documentElement.getAttribute('data-theme'), 'light');
  assert.equal(doc.documentElement.style.colorScheme, 'light');
  assert.equal(doc.meta.content, THEME_COLOR_LIGHT);
});

test('readLightsOn and writeLightsOn handle persistence and unavailable storage safely', () => {
  const storage = createMemoryStorage();
  assert.equal(readLightsOn(storage), false);

  writeLightsOn(true, storage);
  assert.equal(storage.getItem(LIGHTS_STORAGE_KEY), '1');
  assert.equal(readLightsOn(storage), true);

  writeLightsOn(false, storage);
  assert.equal(storage.getItem(LIGHTS_STORAGE_KEY), '0');
  assert.equal(readLightsOn(storage), false);

  const brokenStorage = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(readLightsOn(brokenStorage), false);
  assert.doesNotThrow(() => writeLightsOn(true, brokenStorage));
});

test('resolveLightsFromStorageEvent syncs cross-tab light/dark changes and storage.clear()', () => {
  const storage = createMemoryStorage({ [LIGHTS_STORAGE_KEY]: '1' });
  assert.equal(resolveLightsFromStorageEvent({ key: 'unrelated', newValue: '1' }, storage), null);
  assert.equal(resolveLightsFromStorageEvent({ key: LIGHTS_STORAGE_KEY, newValue: '0' }, storage), false);
  assert.equal(resolveLightsFromStorageEvent({ key: LIGHTS_STORAGE_KEY, newValue: '1' }, storage), true);
  assert.equal(resolveLightsFromStorageEvent({ key: null, newValue: null }, createMemoryStorage()), false);
});

test('readLightsOn, writeLightsOn, and resolveLightsFromStorageEvent survive a throwing window.localStorage getter', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    value: {
      get localStorage() {
        throw new Error('SecurityError: storage blocked');
      },
    },
    configurable: true,
    writable: true,
  });
  try {
    assert.equal(readLightsOn(), false);
    assert.doesNotThrow(() => writeLightsOn(true));
    assert.equal(resolveLightsFromStorageEvent({ key: null }), false);
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'window', originalDescriptor);
    } else {
      delete globalThis.window;
    }
  }
});
