// Popup configuration logic for PageRelay extension
// Note: Popup and background scripts have separate DevTools consoles

let currentConfig = null;
let urlConfigs = [];

// Initialize popup when DOM loads
document.addEventListener('DOMContentLoaded', async () => {
  console.log('[Popup] Initializing...');

  // Load existing configuration
  await loadConfiguration();

  // Set up event listeners
  setupEventListeners();

  // Check for pending picked fields from picker
  checkPendingPickedFields();
});

/**
 * Load configuration from chrome.storage
 */
async function loadConfiguration() {
  try {
    const data = await chrome.storage.sync.get(['backendUrl', 'urlConfigs']);

    // Load backend URL
    if (data.backendUrl) {
      document.getElementById('backendUrl').value = data.backendUrl;
    }

    // Load URL configurations
    urlConfigs = data.urlConfigs || [];
    renderUrlConfigList();

    console.log('[Popup] Configuration loaded:', data);
  } catch (error) {
    console.error('[Popup] Error loading configuration:', error);
    showStatus('Error loading configuration', 'error');
  }
}

/**
 * Set up all event listeners
 */
function setupEventListeners() {
  // Backend URL save button
  document.getElementById('saveBackendBtn').addEventListener('click', saveBackendUrl);

  // Import/Export buttons
  document.getElementById('importConfigBtn').addEventListener('click', importConfig);
  document.getElementById('exportConfigBtn').addEventListener('click', exportConfig);
  document.getElementById('configFileInput').addEventListener('change', handleConfigFileSelect);

  // Add URL configuration button
  document.getElementById('addUrlConfigBtn').addEventListener('click', () => {
    openUrlConfigModal();
  });

  // Modal buttons
  document.getElementById('closeModalBtn').addEventListener('click', closeUrlConfigModal);
  document.getElementById('cancelConfigBtn').addEventListener('click', closeUrlConfigModal);
  document.getElementById('saveConfigBtn').addEventListener('click', saveUrlConfig);
  document.getElementById('deleteConfigBtn').addEventListener('click', deleteUrlConfig);

  // Field management
  document.getElementById('addFieldBtn').addEventListener('click', () => {
    addCustomFieldInput();
  });

  document.getElementById('startPickerBtn').addEventListener('click', startFieldPicker);
}

/**
 * Check for pending picked fields from visual picker
 */
function checkPendingPickedFields() {
  console.log('[Popup] Checking for pending picked fields...');

  // Request pending fields from background
  chrome.runtime.sendMessage({ type: MESSAGE_TYPES.GET_PICKED_FIELDS }, (response) => {
    if (chrome.runtime.lastError) {
      console.error('[Popup] Error getting picked fields:', chrome.runtime.lastError);
      return;
    }

    if (response && response.fields && response.fields.length > 0) {
      console.log('[Popup] Found pending picked fields:', response.fields);

      // Open modal and populate fields after a short delay
      openUrlConfigModal();
      setTimeout(() => handlePickedFields(response.fields), 100);
    } else {
      console.log('[Popup] No pending picked fields');
    }
  });
}

/**
 * Handle picked fields from visual picker
 */
function handlePickedFields(fields) {
  console.log('[Popup] Handling picked fields:', fields);

  const container = document.getElementById('customFieldsContainer');

  // Clear existing fields if this is a new configuration
  if (document.getElementById('configIndex').value === '-1') {
    container.innerHTML = '';
  }

  // Add each picked field
  fields.forEach(field => {
    addCustomFieldInput(field.name, field.selector, field.attribute);
  });

  showStatus('Fields added from picker. Please set a URL pattern and save.', 'success');
}

/**
 * Save backend URL to storage
 */
async function saveBackendUrl() {
  const backendUrl = document.getElementById('backendUrl').value.trim();

  if (!backendUrl) {
    showStatus('Please enter a backend URL', 'error');
    return;
  }

  // Validate URL format
  try {
    new URL(backendUrl);
  } catch (e) {
    showStatus('Invalid URL format', 'error');
    return;
  }

  try {
    await chrome.storage.sync.set({ backendUrl });
    showStatus('Backend URL saved successfully', 'success');
    console.log('[Popup] Backend URL saved:', backendUrl);
  } catch (error) {
    console.error('[Popup] Error saving backend URL:', error);
    showStatus('Error saving backend URL', 'error');
  }
}

/**
 * Render the list of URL configurations
 */
function renderUrlConfigList() {
  const container = document.getElementById('urlConfigList');

  if (urlConfigs.length === 0) {
    container.innerHTML = '<p style="color: #666; font-style: italic; margin-top: 12px;">No URL configurations yet. Click "Add URL Configuration" to create one.</p>';
    return;
  }

  container.innerHTML = urlConfigs.map((config, index) => {
    const fieldCount = config.fields ? config.fields.length : 0;
    return `
      <div class="url-config-item" data-index="${index}">
        <strong>${escapeHtml(config.urlPattern)}</strong>
        <small>${fieldCount} field${fieldCount !== 1 ? 's' : ''}</small>
      </div>
    `;
  }).join('');

  // Add click handlers
  container.querySelectorAll('.url-config-item').forEach(item => {
    item.addEventListener('click', () => {
      const index = parseInt(item.dataset.index);
      editUrlConfig(index);
    });
  });
}

/**
 * Open URL configuration modal
 */
function openUrlConfigModal(configIndex = -1) {
  const modal = document.getElementById('urlConfigModal');
  const deleteBtn = document.getElementById('deleteConfigBtn');

  // Reset form
  document.getElementById('urlPattern').value = '';
  document.getElementById('customFieldsContainer').innerHTML = '';
  document.getElementById('configIndex').value = configIndex;

  if (configIndex >= 0 && urlConfigs[configIndex]) {
    // Edit existing configuration
    const config = urlConfigs[configIndex];
    document.getElementById('urlPattern').value = config.urlPattern;

    // Load fields
    if (config.fields) {
      config.fields.forEach(field => {
        addCustomFieldInput(field.name, field.selector, field.attribute);
      });
    }

    deleteBtn.style.display = 'inline-block';
  } else {
    // New configuration
    deleteBtn.style.display = 'none';

    // Add one empty field by default
    addCustomFieldInput();
  }

  modal.classList.add('active');
}

/**
 * Close URL configuration modal
 */
function closeUrlConfigModal() {
  document.getElementById('urlConfigModal').classList.remove('active');
}

/**
 * Edit existing URL configuration
 */
function editUrlConfig(index) {
  openUrlConfigModal(index);
}

/**
 * Save URL configuration
 */
async function saveUrlConfig() {
  const pattern = document.getElementById('urlPattern').value.trim();
  const configIndex = parseInt(document.getElementById('configIndex').value);

  if (!pattern) {
    showStatus('Please enter a URL pattern', 'error');
    return;
  }

  // Collect custom fields
  const customFields = [];
  const fieldElements = document.getElementById('customFieldsContainer').querySelectorAll('.custom-field');

  for (const fieldEl of fieldElements) {
    const name = fieldEl.querySelector('[data-role="name"]').value.trim();
    const selector = fieldEl.querySelector('[data-role="selector"]').value.trim();
    const attribute = fieldEl.querySelector('[data-role="attribute"]').value;

    if (!name || !selector) {
      showStatus('All fields must have a name and selector', 'error');
      return;
    }

    // Validate selector
    const validation = validateCssSelector(selector);
    if (!validation.valid) {
      showStatus(`Invalid CSS selector "${selector}": ${validation.error}`, 'error');
      return;
    }

    customFields.push({ name, selector, attribute });
  }

  if (customFields.length === 0) {
    showStatus('Please add at least one field', 'error');
    return;
  }

  const config = { urlPattern: pattern, fields: customFields };

  try {
    if (configIndex >= 0) {
      // Update existing
      urlConfigs[configIndex] = config;
    } else {
      // Add new
      urlConfigs.push(config);
    }

    await chrome.storage.sync.set({ urlConfigs });

    console.log('[Popup] URL configuration saved:', config);
    showStatus('Configuration saved successfully', 'success');

    renderUrlConfigList();
    closeUrlConfigModal();
  } catch (error) {
    console.error('[Popup] Error saving URL configuration:', error);
    showStatus('Error saving configuration', 'error');
  }
}

/**
 * Delete URL configuration
 */
async function deleteUrlConfig() {
  const configIndex = parseInt(document.getElementById('configIndex').value);

  if (configIndex < 0 || configIndex >= urlConfigs.length) {
    return;
  }

  if (!confirm('Are you sure you want to delete this configuration?')) {
    return;
  }

  try {
    urlConfigs.splice(configIndex, 1);
    await chrome.storage.sync.set({ urlConfigs });

    console.log('[Popup] URL configuration deleted');
    showStatus('Configuration deleted', 'success');

    renderUrlConfigList();
    closeUrlConfigModal();
  } catch (error) {
    console.error('[Popup] Error deleting configuration:', error);
    showStatus('Error deleting configuration', 'error');
  }
}

/**
 * Add a custom field input row
 */
function addCustomFieldInput(name = '', selector = '', attribute = 'textContent') {
  const container = document.getElementById('customFieldsContainer');

  const fieldDiv = document.createElement('div');
  fieldDiv.className = 'custom-field';
  fieldDiv.innerHTML = `
    <input type="text" placeholder="Field name" value="${escapeHtml(name)}" data-role="name">
    <input type="text" placeholder="CSS selector" value="${escapeHtml(selector)}" data-role="selector">
    <select data-role="attribute">
      <option value="textContent" ${attribute === 'textContent' ? 'selected' : ''}>Text</option>
      <option value="href" ${attribute === 'href' ? 'selected' : ''}>Link (href)</option>
      <option value="src" ${attribute === 'src' ? 'selected' : ''}>Image (src)</option>
      <option value="value" ${attribute === 'value' ? 'selected' : ''}>Value</option>
      <option value="innerText" ${attribute === 'innerText' ? 'selected' : ''}>Inner Text</option>
    </select>
    <button type="button" class="remove-field">×</button>
  `;

  // Add remove button handler
  fieldDiv.querySelector('.remove-field').addEventListener('click', () => {
    fieldDiv.remove();
  });

  container.appendChild(fieldDiv);
}

/**
 * Start visual field picker
 */
async function startFieldPicker() {
  try {
    // Get active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      showStatus('No active tab found', 'error');
      return;
    }

    // Check if URL is restricted
    if (isRestrictedUrl(tab.url)) {
      showStatus('Cannot use picker on restricted pages (chrome://, extension pages, etc.)', 'error');
      return;
    }

    console.log('[Popup] Starting picker on tab:', tab.id);

    // Send message to content script to start picker
    chrome.tabs.sendMessage(tab.id, { type: MESSAGE_TYPES.START_PICKER }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('[Popup] Error starting picker:', chrome.runtime.lastError);
        showStatus('Error starting picker. Try refreshing the page.', 'error');
        return;
      }

      console.log('[Popup] Picker started');
    });

    // Close popup to show the page
    window.close();
  } catch (error) {
    console.error('[Popup] Error in startFieldPicker:', error);
    showStatus('Error starting picker', 'error');
  }
}

/**
 * Show status message
 */
function showStatus(message, type = 'success') {
  const statusEl = document.getElementById('statusMessage');
  statusEl.textContent = message;
  statusEl.className = `status-message ${type}`;
  statusEl.style.display = 'block';

  // Auto-hide after 3 seconds
  setTimeout(() => {
    statusEl.style.display = 'none';
  }, 3000);
}

/**
 * Import configuration from JSON file
 */
function importConfig() {
  console.log('[Popup] Import config button clicked');
  document.getElementById('configFileInput').click();
}

/**
 * Handle file selection for import
 */
async function handleConfigFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;

  console.log('[Popup] Config file selected:', file.name);

  try {
    const text = await file.text();
    const result = importConfigFromJson(text);

    if (!result.success) {
      console.error('[Popup] Config validation failed:', result.errors);
      showStatus(`Invalid configuration: ${result.errors[0]}`, 'error');
      return;
    }

    // Save to chrome.storage
    await chrome.storage.sync.set({
      backendUrl: result.config.backendUrl,
      urlConfigs: result.config.urlConfigs
    });

    // Reload UI
    await loadConfiguration();

    showStatus('Configuration imported successfully!', 'success');
    console.log('[Popup] Configuration imported:', result.config);

  } catch (error) {
    console.error('[Popup] Error importing config:', error);
    showStatus(`Error importing config: ${error.message}`, 'error');
  }

  // Reset file input
  event.target.value = '';
}

/**
 * Export configuration to JSON file
 */
async function exportConfig() {
  console.log('[Popup] Export config button clicked');

  try {
    // Get current configuration
    const data = await chrome.storage.sync.get(['backendUrl', 'urlConfigs']);

    if (!data.backendUrl || !data.urlConfigs || data.urlConfigs.length === 0) {
      showStatus('No configuration to export. Please configure the extension first.', 'error');
      return;
    }

    const config = {
      backendUrl: data.backendUrl,
      urlConfigs: data.urlConfigs
    };

    // Validate before export
    const validation = validateConfig(config);
    if (!validation.valid) {
      console.error('[Popup] Invalid config:', validation.errors);
      showStatus(`Cannot export invalid configuration: ${validation.errors[0]}`, 'error');
      return;
    }

    // Convert to JSON
    const jsonString = exportConfigToJson(config);

    // Create download
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pagerelay-config-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showStatus('Configuration exported successfully!', 'success');
    console.log('[Popup] Configuration exported');

  } catch (error) {
    console.error('[Popup] Error exporting config:', error);
    showStatus(`Error exporting config: ${error.message}`, 'error');
  }
}

console.log('[Popup] Script loaded');
