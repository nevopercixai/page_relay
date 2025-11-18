// Visual field picker for PageRelay extension
// Allows users to click on page elements to generate CSS selectors

let pickerActive = false;
let selectedElements = [];
let pickerPanel = null;
let highlightOverlay = null;

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === MESSAGE_TYPES.START_PICKER) {
    console.log('[Picker] Starting picker');
    startPicker();
    sendResponse({ success: true });
  }

  if (message.type === MESSAGE_TYPES.STOP_PICKER) {
    console.log('[Picker] Stopping picker');
    stopPicker();
    sendResponse({ success: true });
  }
});

/**
 * Start the visual picker
 */
function startPicker() {
  if (pickerActive) {
    console.log('[Picker] Already active');
    return;
  }

  pickerActive = true;
  selectedElements = [];

  createPickerUI();
  attachEventListeners();

  console.log('[Picker] Started');
}

/**
 * Stop the visual picker
 */
function stopPicker() {
  if (!pickerActive) return;

  pickerActive = false;
  removePickerUI();
  detachEventListeners();

  console.log('[Picker] Stopped');
}

/**
 * Create picker UI elements
 */
function createPickerUI() {
  // Create floating control panel
  pickerPanel = document.createElement('div');
  pickerPanel.id = 'pagerelay-picker-panel';
  pickerPanel.style.cssText = `
    position: fixed;
    top: 10px;
    right: 10px;
    z-index: ${Z_INDEX.PICKER_PANEL};
    background: white;
    border: 2px solid #4285f4;
    border-radius: 8px;
    padding: 15px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
    font-size: 14px;
    min-width: 280px;
  `;

  pickerPanel.innerHTML = `
    <div style="margin-bottom: 12px; font-weight: 600; color: #1a73e8;">
      PageRelay Field Picker
    </div>
    <div style="margin-bottom: 8px;">
      Selected: <span id="pagerelay-count" style="font-weight: 600; color: #137333;">0</span>
    </div>
    <div id="pagerelay-list" style="max-height: 200px; overflow-y: auto; margin-bottom: 12px; font-size: 12px;"></div>
    <div style="display: flex; gap: 8px;">
      <button id="pagerelay-done" style="
        flex: 1;
        padding: 8px 16px;
        background: #1a73e8;
        color: white;
        border: none;
        border-radius: 4px;
        font-weight: 500;
        cursor: pointer;
      ">Done</button>
      <button id="pagerelay-cancel" style="
        flex: 1;
        padding: 8px 16px;
        background: #f1f3f4;
        color: #333;
        border: none;
        border-radius: 4px;
        font-weight: 500;
        cursor: pointer;
      ">Cancel</button>
    </div>
  `;

  document.body.appendChild(pickerPanel);

  // Create highlight overlay
  highlightOverlay = document.createElement('div');
  highlightOverlay.id = 'pagerelay-highlight';
  highlightOverlay.style.cssText = `
    position: absolute;
    pointer-events: none;
    z-index: ${Z_INDEX.PICKER_HIGHLIGHT};
    background: rgba(66, 133, 244, 0.2);
    border: 2px solid #4285f4;
    display: none;
  `;
  document.body.appendChild(highlightOverlay);

  // Add button event listeners
  document.getElementById('pagerelay-done').addEventListener('click', finishPicker);
  document.getElementById('pagerelay-cancel').addEventListener('click', cancelPicker);
}

/**
 * Remove picker UI elements
 */
function removePickerUI() {
  if (pickerPanel) {
    pickerPanel.remove();
    pickerPanel = null;
  }

  if (highlightOverlay) {
    highlightOverlay.remove();
    highlightOverlay = null;
  }
}

/**
 * Attach event listeners for picking
 */
function attachEventListeners() {
  document.addEventListener('mouseover', handleMouseOver, true);
  document.addEventListener('mouseout', handleMouseOut, true);
  document.addEventListener('click', handleClick, true);
}

/**
 * Detach event listeners
 */
function detachEventListeners() {
  document.removeEventListener('mouseover', handleMouseOver, true);
  document.removeEventListener('mouseout', handleMouseOut, true);
  document.removeEventListener('click', handleClick, true);
}

/**
 * Handle mouse over to highlight elements
 */
function handleMouseOver(event) {
  if (!pickerActive) return;
  if (isPickerElement(event.target)) return;

  const rect = event.target.getBoundingClientRect();

  highlightOverlay.style.display = 'block';
  highlightOverlay.style.top = (rect.top + window.scrollY) + 'px';
  highlightOverlay.style.left = (rect.left + window.scrollX) + 'px';
  highlightOverlay.style.width = rect.width + 'px';
  highlightOverlay.style.height = rect.height + 'px';
}

/**
 * Handle mouse out to hide highlight
 */
function handleMouseOut(event) {
  if (!pickerActive) return;
  if (isPickerElement(event.target)) return;

  highlightOverlay.style.display = 'none';
}

/**
 * Handle click to select element
 */
function handleClick(event) {
  if (!pickerActive) return;
  if (isPickerElement(event.target)) return;

  event.preventDefault();
  event.stopPropagation();

  const selector = getSelector(event.target);
  const preview = getElementPreview(event.target);
  const attribute = suggestAttribute(event.target);

  // Check if already selected
  const alreadySelected = selectedElements.some(el => el.selector === selector);
  if (alreadySelected) {
    console.log('[Picker] Element already selected:', selector);
    return;
  }

  const fieldName = suggestFieldName(selector, preview);

  selectedElements.push({
    name: fieldName,
    selector: selector,
    attribute: attribute,
    preview: preview
  });

  updatePickerPanel();

  console.log('[Picker] Selected element:', { selector, fieldName, attribute });
}

/**
 * Check if element is part of picker UI
 */
function isPickerElement(element) {
  return element.closest('#pagerelay-picker-panel') ||
         element.id === 'pagerelay-highlight';
}

/**
 * Generate CSS selector for element
 */
function getSelector(element) {
  // Try ID first (most specific)
  if (element.id && document.querySelectorAll(`#${element.id}`).length === 1) {
    return `#${element.id}`;
  }

  // Try class combinations
  if (element.className && typeof element.className === 'string') {
    const classes = element.className.split(' ').filter(c => c.trim());
    if (classes.length > 0) {
      const classSelector = `.${classes.join('.')}`;
      if (document.querySelectorAll(classSelector).length === 1) {
        return classSelector;
      }
      // Use first class only
      const firstClassSelector = `.${classes[0]}`;
      return firstClassSelector;
    }
  }

  // Build path from parent elements
  const path = [];
  let current = element;
  let depth = 0;
  const maxDepth = 5;

  while (current && current !== document.body && depth < maxDepth) {
    let selector = current.tagName.toLowerCase();

    // Add ID if available
    if (current.id) {
      path.unshift(`#${current.id}`);
      break;
    }

    // Add first class if available
    if (current.className && typeof current.className === 'string') {
      const classes = current.className.split(' ').filter(c => c.trim());
      if (classes.length > 0) {
        selector += `.${classes[0]}`;
      }
    }

    // Add nth-of-type if there are siblings of same type
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        child => child.tagName === current.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }

    path.unshift(selector);
    current = current.parentElement;
    depth++;
  }

  return path.join(' > ');
}

/**
 * Get preview text for element
 */
function getElementPreview(element) {
  let text = '';

  if (element.tagName === 'IMG') {
    text = element.alt || element.src || '';
  } else if (element.tagName === 'INPUT') {
    text = element.value || element.placeholder || '';
  } else {
    text = element.textContent || element.innerText || '';
  }

  return text.trim().substring(0, 50).replace(/\s+/g, ' ');
}

/**
 * Suggest appropriate attribute for element
 */
function suggestAttribute(element) {
  const tag = element.tagName.toLowerCase();

  if (tag === 'a' && element.href) return 'href';
  if (tag === 'img' && element.src) return 'src';
  if (tag === 'input' && element.value !== undefined) return 'value';

  return 'textContent';
}

/**
 * Update picker panel with selected elements
 */
function updatePickerPanel() {
  const countEl = document.getElementById('pagerelay-count');
  const listEl = document.getElementById('pagerelay-list');

  countEl.textContent = selectedElements.length;

  if (selectedElements.length === 0) {
    listEl.innerHTML = '<div style="color: #666; font-style: italic;">Click on page elements to select them</div>';
    return;
  }

  listEl.innerHTML = selectedElements.map((el, index) => `
    <div style="
      padding: 6px;
      margin-bottom: 4px;
      background: #f8f9fa;
      border-radius: 4px;
      border: 1px solid #e8eaed;
      display: flex;
      justify-content: space-between;
      align-items: center;
    ">
      <div style="flex: 1; min-width: 0;">
        <div style="font-weight: 500; color: #1a73e8; margin-bottom: 2px;">
          ${escapeHtml(el.name)}
        </div>
        <div style="color: #666; font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
          ${escapeHtml(el.preview)}
        </div>
      </div>
      <button data-index="${index}" style="
        background: #d93025;
        color: white;
        border: none;
        border-radius: 3px;
        padding: 4px 8px;
        cursor: pointer;
        font-size: 12px;
        margin-left: 8px;
      ">×</button>
    </div>
  `).join('');

  // Add remove button listeners
  listEl.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      const index = parseInt(btn.dataset.index);
      selectedElements.splice(index, 1);
      updatePickerPanel();
    });
  });
}

/**
 * Finish picking and send results
 */
function finishPicker() {
  if (selectedElements.length === 0) {
    alert('Please select at least one element');
    return;
  }

  console.log('[Picker] Finishing with elements:', selectedElements);

  // Send to background (NOT directly to popup - popup is closed!)
  chrome.runtime.sendMessage({
    type: MESSAGE_TYPES.PICKER_DONE,
    fields: selectedElements
  }, (response) => {
    if (chrome.runtime.lastError) {
      console.error('[Picker] Error sending fields:', chrome.runtime.lastError);
    } else {
      console.log('[Picker] Fields sent successfully');
    }
  });

  stopPicker();
}

/**
 * Cancel picking
 */
function cancelPicker() {
  console.log('[Picker] Cancelled');
  stopPicker();
}

console.log('[Picker] Script loaded');
