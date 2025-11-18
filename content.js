// Content script for PageRelay extension
// Handles data extraction from pages and HTML injection

console.log('[Content] Script loaded on:', window.location.href);

// Initialize when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContent);
} else {
  initContent();
}

/**
 * Initialize content script
 */
async function initContent() {
  console.log('[Content] Initializing...');

  // Check if current URL matches any configured patterns
  await checkAndProcessPage();
}

/**
 * Check if current page matches any URL configurations and process it
 */
async function checkAndProcessPage() {
  try {
    const currentUrl = window.location.href;

    // Get URL configurations from storage
    const { urlConfigs = [] } = await chrome.storage.sync.get('urlConfigs');

    console.log('[Content] Checking URL configurations:', urlConfigs.length);
    console.log('[Content] Current URL:', currentUrl);

    // Debug: Log all configurations
    urlConfigs.forEach((config, index) => {
      console.log(`[Content] Config ${index}:`, {
        urlPattern: config.urlPattern,
        hasFields: !!config.fields,
        fieldCount: config.fields?.length || 0,
        matches: matchesPattern(currentUrl, config.urlPattern)
      });
    });

    // Find matching configuration
    const matchingConfig = urlConfigs.find(config =>
      matchesPattern(currentUrl, config.urlPattern)
    );

    if (matchingConfig) {
      console.log('[Content] Found matching configuration:', matchingConfig.urlPattern);
      await collectAndSendData(matchingConfig);
    } else {
      console.log('[Content] No matching configuration for:', currentUrl);
    }
  } catch (error) {
    console.error('[Content] Error in checkAndProcessPage:', error);
  }
}

/**
 * Collect data from page using CSS selectors and send to backend
 */
async function collectAndSendData(config) {
  try {
    console.log('[Content] Collecting data with config:', config);

    // Build page data object
    const pageData = {
      url: window.location.href,
      title: document.title,
      timestamp: new Date().toISOString(),
      fields: {}
    };

    // Collect fields using CSS selectors
    let fieldsCollected = 0;
    let fieldsNotFound = 0;

    config.fields.forEach(field => {
      try {
        const element = document.querySelector(field.selector);

        if (element) {
          let value = null;

          // Extract value based on specified attribute
          if (field.attribute === 'textContent') {
            value = element.textContent?.trim();
          } else if (field.attribute === 'innerText') {
            value = element.innerText?.trim();
          } else if (field.attribute === 'href') {
            value = element.href || element.getAttribute('href');
          } else if (field.attribute === 'src') {
            value = element.src || element.getAttribute('src');
          } else if (field.attribute === 'value') {
            value = element.value;
          } else {
            // Generic attribute access
            value = element.getAttribute(field.attribute) || element[field.attribute];
          }

          if (value !== null && value !== undefined) {
            pageData.fields[field.name] = value;
            fieldsCollected++;
            console.log(`[Content] Collected field "${field.name}":`, value.substring(0, 100));
          } else {
            fieldsNotFound++;
            console.warn(`[Content] Field "${field.name}" found but value is null/undefined`);
          }
        } else {
          fieldsNotFound++;
          console.warn(`[Content] Element not found for field "${field.name}" with selector:`, field.selector);
        }
      } catch (error) {
        fieldsNotFound++;
        console.error(`[Content] Error collecting field "${field.name}":`, error);
      }
    });

    console.log(`[Content] Collection summary: ${fieldsCollected} collected, ${fieldsNotFound} not found`);

    if (fieldsCollected === 0) {
      console.warn('[Content] No fields were collected. Aborting send.');
      return;
    }

    // Send data to background script
    console.log('[Content] Sending data to background:', pageData);

    chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.PAGE_DATA,
      data: pageData
    }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('[Content] Error sending data:', chrome.runtime.lastError);
        return;
      }

      console.log('[Content] Response from background:', response);

      if (response && response.success) {
        if (response.injectHtml) {
          console.log('[Content] Injecting HTML response');
          injectHtml(response.injectHtml);
        }

        if (response.message) {
          console.log('[Content] Backend message:', response.message);
        }
      } else if (response && response.error) {
        console.error('[Content] Backend error:', response.error);
      }
    });
  } catch (error) {
    console.error('[Content] Error in collectAndSendData:', error);
  }
}

/**
 * Inject HTML content into the page
 */
function injectHtml(html) {
  try {
    console.log('[Content] Injecting HTML...');

    // Create container for injected content
    const container = document.createElement('div');
    container.id = 'pagerelay-injected-content';
    container.style.cssText = `
      z-index: ${Z_INDEX.INJECTED_CONTENT};
      position: relative;
    `;

    // Sanitize and set HTML
    container.innerHTML = html;

    // Insert at the beginning of body
    if (document.body.firstChild) {
      document.body.insertBefore(container, document.body.firstChild);
    } else {
      document.body.appendChild(container);
    }

    console.log('[Content] HTML injected successfully');

    // Add event listeners to injected content if needed
    setupInjectedContentHandlers(container);
  } catch (error) {
    console.error('[Content] Error injecting HTML:', error);
  }
}

/**
 * Setup event handlers for injected content
 */
function setupInjectedContentHandlers(container) {
  // Find and handle any close buttons
  const closeButtons = container.querySelectorAll('[data-pagerelay-close]');
  closeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      container.remove();
      console.log('[Content] Injected content removed by user');
    });
  });

  // Find and handle any action buttons
  const actionButtons = container.querySelectorAll('[data-pagerelay-action]');
  actionButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.pagerelayAction;
      console.log('[Content] Action button clicked:', action);
      // You can extend this to handle custom actions
    });
  });
}

/**
 * Listen for messages from popup or background
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[Content] Received message:', message.type);

  // Picker messages are handled by picker.js
  // Add any other message handlers here if needed

  return false;
});

/**
 * Handle URL changes for single-page applications
 */
let lastUrl = window.location.href;

// Use MutationObserver to detect URL changes in SPAs
const observer = new MutationObserver(() => {
  const currentUrl = window.location.href;
  if (currentUrl !== lastUrl) {
    console.log('[Content] URL changed from', lastUrl, 'to', currentUrl);
    lastUrl = currentUrl;

    // Wait a bit for page to update, then check and process
    setTimeout(() => {
      checkAndProcessPage();
    }, 1000);
  }
});

// Start observing
observer.observe(document.body, {
  childList: true,
  subtree: true
});

// Also listen for history API changes
window.addEventListener('popstate', () => {
  console.log('[Content] History popstate event');
  setTimeout(() => {
    checkAndProcessPage();
  }, 500);
});

// Listen for pushState and replaceState
const originalPushState = history.pushState;
const originalReplaceState = history.replaceState;

history.pushState = function(...args) {
  originalPushState.apply(this, args);
  console.log('[Content] History pushState');
  setTimeout(() => {
    checkAndProcessPage();
  }, 500);
};

history.replaceState = function(...args) {
  originalReplaceState.apply(this, args);
  console.log('[Content] History replaceState');
  setTimeout(() => {
    checkAndProcessPage();
  }, 500);
};

console.log('[Content] Initialization complete');
