// Background service worker for PageRelay extension
// CRITICAL: Never use variables to store state - service workers can terminate unpredictably
// Always use chrome.storage.local for data that needs to survive restarts

const MESSAGE_TYPES = {
  PAGE_DATA: 'PAGE_DATA',
  START_PICKER: 'START_PICKER',
  STOP_PICKER: 'STOP_PICKER',
  PICKER_DONE: 'PICKER_DONE',
  GET_PICKED_FIELDS: 'GET_PICKED_FIELDS'
};

// Message handler for all incoming messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[Background] Received message:', message.type);

  if (message.type === MESSAGE_TYPES.PICKER_DONE) {
    handlePickerDone(message.fields, sendResponse);
    return true; // Keep channel open for async response
  }

  if (message.type === MESSAGE_TYPES.GET_PICKED_FIELDS) {
    handleGetPickedFields(sendResponse);
    return true; // Keep channel open for async response
  }

  if (message.type === MESSAGE_TYPES.PAGE_DATA) {
    handlePageData(message.data, sendResponse);
    return true; // Keep channel open for async response
  }

  return false; // Synchronous response, no need to keep channel open
});

/**
 * Handles completion of field picking
 * Stores fields in chrome.storage.local and attempts to reopen popup
 */
async function handlePickerDone(fields, sendResponse) {
  try {
    console.log('[Background] Storing picked fields:', fields);

    // Store in chrome.storage.local (NOT a variable - survives service worker restart)
    await chrome.storage.local.set({ pendingPickedFields: fields });

    console.log('[Background] Fields stored, attempting to reopen popup');

    // Try to reopen popup - may fail if user interaction required
    try {
      await chrome.action.openPopup();
    } catch (error) {
      // Silently fail - user can manually reopen popup
      console.log('[Background] Could not auto-open popup (user must click extension icon)');
    }

    sendResponse({ success: true });
  } catch (error) {
    console.error('[Background] Error in handlePickerDone:', error);
    sendResponse({ success: false, error: error.message });
  }
}

/**
 * Retrieves and clears pending picked fields from storage
 */
async function handleGetPickedFields(sendResponse) {
  try {
    console.log('[Background] Retrieving picked fields');

    // Get fields from storage
    const result = await chrome.storage.local.get('pendingPickedFields');
    const fields = result.pendingPickedFields || [];

    console.log('[Background] Retrieved fields:', fields);

    // Clear the pending fields after retrieval
    if (fields.length > 0) {
      await chrome.storage.local.remove('pendingPickedFields');
      console.log('[Background] Cleared pending fields');
    }

    sendResponse({ fields: fields });
  } catch (error) {
    console.error('[Background] Error in handleGetPickedFields:', error);
    sendResponse({ fields: [] });
  }
}

/**
 * Handles page data submission to backend
 * Fetches backend URL from storage and sends data
 */
async function handlePageData(pageData, sendResponse) {
  try {
    console.log('[Background] Processing page data:', pageData);

    // Get backend URL from storage
    const { backendUrl } = await chrome.storage.sync.get('backendUrl');

    if (!backendUrl) {
      console.error('[Background] No backend URL configured');
      sendResponse({
        success: false,
        error: 'Backend URL not configured. Please set it in extension settings.'
      });
      return;
    }

    console.log('[Background] Sending data to backend:', backendUrl);

    // Send data to backend
    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'PageRelay-Extension/1.0'
      },
      body: JSON.stringify(pageData)
    });

    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    console.log('[Background] Backend response:', data);

    sendResponse({
      success: true,
      injectHtml: data.injectHtml || null,
      message: data.message || 'Data sent successfully'
    });
  } catch (error) {
    console.error('[Background] Error in handlePageData:', error);
    sendResponse({
      success: false,
      error: error.message
    });
  }
}

// Log when service worker starts
console.log('[Background] PageRelay service worker initialized');

// Initialize default settings on install
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[Background] Extension installed/updated:', details.reason);

  if (details.reason === 'install') {
    // Set default configuration
    await chrome.storage.sync.set({
      backendUrl: '',
      urlConfigs: []
    });
    console.log('[Background] Default configuration initialized');
  }
});
