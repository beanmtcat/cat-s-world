import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HTML_CODE_COPY_MARKUP,
  copyTextToClipboard,
  enhanceHtmlCodeBlocks,
  extractCodeBlockText,
  handleHtmlCodeCopyClick,
} from './code-copy.js';

class FakeClassList {
  constructor(initial = '') {
    this.set = new Set(initial.split(/\s+/).filter(Boolean));
  }
  add(name) {
    this.set.add(name);
  }
  remove(name) {
    this.set.delete(name);
  }
  contains(name) {
    return this.set.has(name);
  }
}

class FakeElement {
  constructor(tagName, ownerDocument) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.children = [];
    this.childNodes = [];
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.innerHTML = '';
    this.classList = new FakeClassList();
  }
  get parentElement() {
    return this.parentNode instanceof FakeElement ? this.parentNode : null;
  }
  set className(value) {
    this.classList = new FakeClassList(value);
  }
  get className() {
    return [...this.classList.set].join(' ');
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  appendChild(node) {
    if (typeof node === 'string') {
      this.childNodes.push(node);
      return node;
    }
    if (node.parentNode) node.parentNode.removeChild(node);
    node.parentNode = this;
    this.childNodes.push(node);
    this.children.push(node);
    return node;
  }
  removeChild(node) {
    this.childNodes = this.childNodes.filter((item) => item !== node);
    this.children = this.children.filter((item) => item !== node);
    node.parentNode = null;
    return node;
  }
  insertBefore(newNode, referenceNode) {
    if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
    newNode.parentNode = this;
    const nodeIndex = this.childNodes.indexOf(referenceNode);
    this.childNodes.splice(nodeIndex >= 0 ? nodeIndex : this.childNodes.length, 0, newNode);
    const childIndex = this.children.indexOf(referenceNode);
    this.children.splice(childIndex >= 0 ? childIndex : this.children.length, 0, newNode);
    return newNode;
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
  get textContent() {
    return this.childNodes.map((node) => (typeof node === 'string' ? node : node.textContent)).join('');
  }
  matches(selector) {
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    return this.tagName === selector.toUpperCase();
  }
  closest(selector) {
    let current = this;
    while (current) {
      if (current.matches(selector)) return current;
      current = current.parentElement;
    }
    return null;
  }
  querySelectorAll(selector) {
    const results = [];
    const visit = (node) => {
      for (const child of node.children) {
        if (child.matches(selector)) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function createFakeDocument() {
  const doc = {
    createElement(tag) {
      return new FakeElement(tag, doc);
    },
  };
  doc.body = doc.createElement('body');
  return doc;
}

test('extractCodeBlockText reads all code elements and mixed text nodes in pre', () => {
  const doc = createFakeDocument();
  const pre = doc.createElement('pre');
  const first = doc.createElement('code');
  first.appendChild('echo first');
  const second = doc.createElement('code');
  second.appendChild('echo second');
  pre.appendChild(first);
  pre.appendChild('\n');
  pre.appendChild(second);

  assert.equal(extractCodeBlockText(pre), 'echo first\necho second');

  const mixed = doc.createElement('pre');
  mixed.appendChild('# header\n');
  const middle = doc.createElement('code');
  middle.appendChild('  const x = 1;');
  mixed.appendChild(middle);
  mixed.appendChild('\n# footer');

  assert.equal(extractCodeBlockText(mixed), '# header\n  const x = 1;\n# footer');
});

test('enhanceHtmlCodeBlocks wraps top-level pre elements and handleHtmlCodeCopyClick copies full text with feedback', async () => {
  const doc = createFakeDocument();
  const pre = doc.createElement('pre');
  const first = doc.createElement('code');
  first.appendChild('echo first');
  const second = doc.createElement('code');
  second.appendChild('echo second');
  pre.appendChild(first);
  pre.appendChild('\n');
  pre.appendChild(second);
  doc.body.appendChild(pre);

  enhanceHtmlCodeBlocks(doc.body);
  // Running twice must not double-wrap.
  enhanceHtmlCodeBlocks(doc.body);

  const blocks = doc.body.querySelectorAll('.codeBlock');
  assert.equal(blocks.length, 1);
  const button = blocks[0].querySelector('.codeCopyButton');
  assert.ok(button);
  assert.equal(button.getAttribute('aria-label'), '复制代码');
  assert.equal(button.getAttribute('title'), '复制代码');
  assert.equal(HTML_CODE_COPY_MARKUP.includes('复制'), false);
  assert.equal(HTML_CODE_COPY_MARKUP.includes('width="16" height="16"'), true);

  let copiedValue = '';
  let scheduledReset = null;
  const ok = await handleHtmlCodeCopyClick(button, {
    copy: async (text) => {
      copiedValue = text;
      return true;
    },
    setTimer: (fn) => {
      scheduledReset = fn;
      return 42;
    },
    clearTimer: () => {},
  });

  assert.equal(ok, true);
  assert.equal(copiedValue, 'echo first\necho second');
  assert.equal(button.classList.contains('isCopied'), true);
  assert.equal(button.getAttribute('aria-label'), '已复制代码');
  assert.equal(button.getAttribute('title'), '已复制代码');

  scheduledReset();
  assert.equal(button.classList.contains('isCopied'), false);
  assert.equal(button.getAttribute('aria-label'), '复制代码');
  assert.equal(button.getAttribute('title'), '复制代码');
});

test('copyTextToClipboard prefers Clipboard API and falls back to execCommand when blocked', async () => {
  let written = '';
  const okPrimary = await copyTextToClipboard('line1\nline2', {
    navigator: {
      clipboard: {
        writeText: async (text) => {
          written = text;
        },
      },
    },
  });
  assert.equal(okPrimary, true);
  assert.equal(written, 'line1\nline2');

  const doc = createFakeDocument();
  let selectedText = '';
  doc.execCommand = (cmd) => cmd === 'copy';
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = (tag) => {
    const el = origCreate(tag);
    el.select = () => {
      selectedText = el.value;
    };
    return el;
  };
  const okFallback = await copyTextToClipboard('fallback\n  code', {
    navigator: {
      clipboard: {
        writeText: async () => {
          throw new Error('blocked');
        },
      },
    },
    document: doc,
  });
  assert.equal(okFallback, true);
  assert.equal(selectedText, 'fallback\n  code');
  assert.equal(doc.body.children.length, 0);
});
