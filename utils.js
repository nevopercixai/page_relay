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

  // First escape regex special chars (keeping * and ? unescaped)
  let regexPattern = escapeRegex(pattern);

  // Then convert glob wildcards to regex
  regexPattern = regexPattern.replace(/\*/g, '.*');  // * matches any characters
  regexPattern = regexPattern.replace(/\?/g, '.');   // ? matches single character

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

/**
 * Validates configuration object against schema
 * @param {object} config - Configuration object to validate
 * @returns {object} {valid: boolean, errors: array}
 */
function validateConfig(config) {
  const errors = [];

  // Check if config is an object
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Configuration must be a JSON object'] };
  }

  // Validate backendUrl
  if (!config.backendUrl) {
    errors.push('backendUrl is required');
  } else if (typeof config.backendUrl !== 'string') {
    errors.push('backendUrl must be a string');
  } else if (!/^https?:\/\/.+/.test(config.backendUrl)) {
    errors.push('backendUrl must start with http:// or https://');
  }

  // Validate urlConfigs
  if (!config.urlConfigs) {
    errors.push('urlConfigs is required');
  } else if (!Array.isArray(config.urlConfigs)) {
    errors.push('urlConfigs must be an array');
  } else if (config.urlConfigs.length === 0) {
    errors.push('urlConfigs must contain at least one configuration');
  } else {
    // Validate each URL config
    config.urlConfigs.forEach((urlConfig, index) => {
      if (!urlConfig || typeof urlConfig !== 'object') {
        errors.push(`urlConfigs[${index}] must be an object`);
        return;
      }

      // Validate urlPattern
      if (!urlConfig.urlPattern) {
        errors.push(`urlConfigs[${index}].urlPattern is required`);
      } else if (typeof urlConfig.urlPattern !== 'string') {
        errors.push(`urlConfigs[${index}].urlPattern must be a string`);
      } else if (urlConfig.urlPattern.trim().length === 0) {
        errors.push(`urlConfigs[${index}].urlPattern cannot be empty`);
      }

      // Validate fields
      if (!urlConfig.fields) {
        errors.push(`urlConfigs[${index}].fields is required`);
      } else if (!Array.isArray(urlConfig.fields)) {
        errors.push(`urlConfigs[${index}].fields must be an array`);
      } else if (urlConfig.fields.length === 0) {
        errors.push(`urlConfigs[${index}].fields must contain at least one field`);
      } else {
        // Validate each field
        urlConfig.fields.forEach((field, fieldIndex) => {
          if (!field || typeof field !== 'object') {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}] must be an object`);
            return;
          }

          // Validate name
          if (!field.name) {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}].name is required`);
          } else if (typeof field.name !== 'string') {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}].name must be a string`);
          } else if (!/^[a-zA-Z0-9_-]+$/.test(field.name)) {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}].name must contain only alphanumeric characters, underscores, and hyphens`);
          }

          // Validate selector
          if (!field.selector) {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}].selector is required`);
          } else if (typeof field.selector !== 'string') {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}].selector must be a string`);
          } else if (field.selector.trim().length === 0) {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}].selector cannot be empty`);
          }

          // Validate attribute
          if (!field.attribute) {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}].attribute is required`);
          } else if (typeof field.attribute !== 'string') {
            errors.push(`urlConfigs[${index}].fields[${fieldIndex}].attribute must be a string`);
          } else {
            const validAttributes = [
              'textContent', 'innerText', 'href', 'src', 'value',
              'alt', 'title', 'data-value'
            ];
            if (!validAttributes.includes(field.attribute)) {
              errors.push(`urlConfigs[${index}].fields[${fieldIndex}].attribute must be one of: ${validAttributes.join(', ')}`);
            }
          }
        });
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Exports current configuration to JSON string
 * @param {object} config - Configuration object
 * @returns {string} JSON string
 */
function exportConfigToJson(config) {
  return JSON.stringify(config, null, 2);
}

/**
 * Imports configuration from JSON string
 * @param {string} jsonString - JSON string to parse
 * @returns {object} {success: boolean, config: object|null, errors: array}
 */
function importConfigFromJson(jsonString) {
  try {
    const config = JSON.parse(jsonString);
    const validation = validateConfig(config);

    if (!validation.valid) {
      return {
        success: false,
        config: null,
        errors: validation.errors
      };
    }

    return {
      success: true,
      config: config,
      errors: []
    };
  } catch (error) {
    return {
      success: false,
      config: null,
      errors: [`Invalid JSON: ${error.message}`]
    };
  }
}
