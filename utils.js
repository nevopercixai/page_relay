// Shared constants and utility functions for PageRelay extension

const MESSAGE_TYPES = {
  PAGE_DATA: 'PAGE_DATA',
  START_PICKER: 'START_PICKER',
  STOP_PICKER: 'STOP_PICKER',
  PICKER_DONE: 'PICKER_DONE',
  GET_PICKED_FIELDS: 'GET_PICKED_FIELDS'
};

const Z_INDEX = {
  INJECTED_CONTENT: 999999,
  PICKER_HIGHLIGHT: 999998,
  PICKER_PANEL: 1000000
};

/**
 * Escapes HTML special characters to prevent XSS
 * @param {string} text - Text to escape
 * @returns {string} Escaped HTML
 */
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Matches URL against glob pattern with wildcards
 * @param {string} url - URL to test
 * @param {string} pattern - Glob pattern with * and ? wildcards
 * @returns {boolean} True if URL matches pattern
 */
function matchesPattern(url, pattern) {
  if (!pattern || !url) return false;

  // Escape special regex characters except * and ?
  const escapeRegex = (str) => str.replace(/[.+^${}()|[\]\\]/g, '\\$&');

  // Convert glob pattern to regex
  const regexPattern = escapeRegex(pattern)
    .replace(/\\\*/g, '.*')  // * matches any characters
    .replace(/\\\?/g, '.');  // ? matches single character

  const regex = new RegExp(`^${regexPattern}$`, 'i');
  return regex.test(url);
}

/**
 * Validates a CSS selector
 * @param {string} selector - CSS selector to validate
 * @returns {object} {valid: boolean, error: string|null}
 */
function validateCssSelector(selector) {
  if (!selector || typeof selector !== 'string') {
    return { valid: false, error: 'Selector must be a non-empty string' };
  }

  try {
    document.createDocumentFragment().querySelector(selector);
    return { valid: true, error: null };
  } catch (e) {
    return { valid: false, error: e.message };
  }
}

/**
 * Checks if URL is restricted (cannot inject content scripts)
 * @param {string} url - URL to check
 * @returns {boolean} True if URL is restricted
 */
function isRestrictedUrl(url) {
  if (!url) return true;

  const restrictedPatterns = [
    'chrome://',
    'chrome-extension://',
    'edge://',
    'about:',
    'chrome.google.com/webstore',
    'microsoftedge.microsoft.com/addons'
  ];

  return restrictedPatterns.some(pattern => url.includes(pattern));
}

/**
 * Generates a field name suggestion based on selector and content
 * @param {string} selector - CSS selector
 * @param {string} preview - Preview text content
 * @returns {string} Suggested field name
 */
function suggestFieldName(selector, preview) {
  // Try to extract meaningful name from selector
  if (selector.includes('id=')) {
    const match = selector.match(/#([a-zA-Z0-9_-]+)/);
    if (match) return match[1];
  }

  if (selector.includes('class=')) {
    const match = selector.match(/\.([a-zA-Z0-9_-]+)/);
    if (match) return match[1].replace(/-/g, '_');
  }

  // Use preview text if available
  if (preview) {
    const words = preview.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 2)
      .slice(0, 2);
    if (words.length > 0) {
      return words.join('_');
    }
  }

  // Fallback to element tag name
  const tagMatch = selector.match(/^([a-z]+)/i);
  return tagMatch ? tagMatch[1] : 'field';
}
