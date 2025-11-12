# PageRelay Architecture Documentation

This document explains the technical architecture and critical design decisions for the PageRelay Chrome extension.

## Table of Contents

1. [Core Architecture](#core-architecture)
2. [Critical Design Decisions](#critical-design-decisions)
3. [File Structure](#file-structure)
4. [Message Passing](#message-passing)
5. [State Management](#state-management)
6. [Script Loading Order](#script-loading-order)
7. [Common Pitfalls](#common-pitfalls)
8. [Security Considerations](#security-considerations)

## Core Architecture

### Manifest V3 Service Worker Model

PageRelay uses Chrome's Manifest V3 architecture, which differs significantly from Manifest V2:

```
┌─────────────────────────────────────────────────────────┐
│                     Chrome Browser                       │
│                                                          │
│  ┌────────────┐         ┌─────────────┐                │
│  │   Popup    │────────▶│  Background │                │
│  │ (popup.js) │         │(background.js│                │
│  └────────────┘         │Service Worker)│               │
│                          └──────┬──────┘                │
│                                 │                        │
│                                 │                        │
│  ┌──────────────────────────────┼─────────────────┐    │
│  │         Web Page             │                  │    │
│  │                              │                  │    │
│  │  ┌──────────┐    ┌──────────▼────┐            │    │
│  │  │ picker.js│    │   content.js  │            │    │
│  │  └──────────┘    └───────────────┘            │    │
│  │                                                 │    │
│  │  ┌──────────────────────────┐                  │    │
│  │  │       utils.js           │                  │    │
│  │  │  (Shared Constants)      │                  │    │
│  │  └──────────────────────────┘                  │    │
│  └─────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
                         │
                         │ HTTP POST
                         ▼
                ┌─────────────────┐
                │  Backend API    │
                │  (Your Server)  │
                └─────────────────┘
```

### Component Responsibilities

#### 1. background.js (Service Worker)
- **Role**: Message broker and API communicator
- **State**: NEVER stores state in variables (service workers terminate!)
- **Storage**: Uses `chrome.storage.local` for temporary data
- **Functions**:
  - Routes messages between popup and content scripts
  - Stores picked fields when popup closes
  - Communicates with backend API
  - Handles HTTP requests/responses

#### 2. content.js (Content Script)
- **Role**: Data extraction and HTML injection
- **Runs On**: Every web page (filtered by manifest)
- **Functions**:
  - Checks URL against configured patterns
  - Extracts data using CSS selectors
  - Sends data to background script
  - Injects HTML responses into page
  - Monitors SPA navigation

#### 3. picker.js (Content Script)
- **Role**: Visual element selector
- **Runs On**: Every web page (loaded but dormant until activated)
- **Functions**:
  - Creates interactive picker UI
  - Generates CSS selectors from clicked elements
  - Sends selected fields to background script
  - Manages highlight overlay

#### 4. popup.js (Popup Script)
- **Role**: Configuration UI
- **Lifecycle**: Only exists while popup is open
- **Functions**:
  - Manages URL configurations
  - Handles field editing
  - Triggers picker activation
  - Saves to chrome.storage

#### 5. utils.js (Shared Library)
- **Role**: Shared constants and utility functions
- **Loaded By**: All scripts
- **Contains**:
  - MESSAGE_TYPES constants
  - Z_INDEX constants
  - Shared utility functions (escapeHtml, matchesPattern, etc.)

## Critical Design Decisions

### 1. Service Worker State Management

**THE GOLDEN RULE: Never store state in variables in background.js**

❌ **WRONG:**
```javascript
// background.js
let pendingFields = []; // BAD! Service worker can terminate and lose this

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'PICKER_DONE') {
    pendingFields = msg.fields; // LOST when service worker restarts!
  }
});
```

✅ **CORRECT:**
```javascript
// background.js
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'PICKER_DONE') {
    chrome.storage.local.set({ pendingFields: msg.fields }); // SAFE!
  }
});
```

**Why?**
Service workers can terminate at any time to save resources. When they restart, all variables are reset. Only `chrome.storage` persists.

### 2. Script Loading Order

**CRITICAL: utils.js MUST load first everywhere**

✅ **manifest.json:**
```json
{
  "content_scripts": [{
    "js": ["utils.js", "content.js", "picker.js"]  // utils.js FIRST!
  }]
}
```

✅ **popup.html:**
```html
<script src="utils.js"></script>  <!-- FIRST! -->
<script src="popup.js"></script>  <!-- SECOND! -->
```

❌ **WRONG:**
```json
{
  "content_scripts": [{
    "js": ["content.js", "utils.js", "picker.js"]  // ERROR! utils.js not first
  }]
}
```

**Why?**
All scripts need MESSAGE_TYPES, Z_INDEX, and utility functions. If utils.js doesn't load first, other scripts will throw "ReferenceError: MESSAGE_TYPES is not defined".

### 3. Async Message Handling

**CRITICAL: Return true from async message listeners**

✅ **CORRECT:**
```javascript
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'ASYNC_OPERATION') {
    doAsyncWork().then(result => {
      sendResponse({ success: true, result });
    });
    return true; // CRITICAL! Keeps channel open
  }
});
```

❌ **WRONG:**
```javascript
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'ASYNC_OPERATION') {
    doAsyncWork().then(result => {
      sendResponse({ success: true, result }); // Won't work!
    });
    // Missing return true! Channel closes immediately!
  }
});
```

**Why?**
Chrome closes the message channel immediately after the listener returns unless you return `true`, which signals that you'll call `sendResponse` asynchronously.

### 4. Picker → Popup Communication

**THE CHALLENGE: Popup closes when picker starts**

```
User clicks "Start Picker" in Popup
    ↓
Popup sends message to Content Script
    ↓
Popup calls window.close() (must close to show page)
    ↓
User picks fields
    ↓
Picker needs to send fields back to Popup
    ↓
BUT POPUP IS CLOSED! ❌
```

**THE SOLUTION: Use Background as intermediary**

```
1. Picker sends fields to Background (runtime.sendMessage)
2. Background stores fields in chrome.storage.local
3. Background tries to reopen popup (may fail - requires user interaction)
4. User manually reopens popup
5. Popup checks for pending fields on load
6. Popup retrieves and clears fields from storage
7. Popup populates form with fields
```

**Code Flow:**

```javascript
// picker.js
chrome.runtime.sendMessage({
  type: MESSAGE_TYPES.PICKER_DONE,
  fields: selectedElements
});

// background.js
chrome.runtime.onMessage.addListener(async (msg) => {
  if (msg.type === MESSAGE_TYPES.PICKER_DONE) {
    await chrome.storage.local.set({ pendingPickedFields: msg.fields });
    chrome.action.openPopup().catch(() => {}); // Try to reopen (may fail)
  }
});

// popup.js - on load
chrome.runtime.sendMessage({ type: MESSAGE_TYPES.GET_PICKED_FIELDS }, (response) => {
  if (response.fields.length > 0) {
    populateFields(response.fields);
  }
});

// background.js
if (msg.type === MESSAGE_TYPES.GET_PICKED_FIELDS) {
  const { pendingPickedFields } = await chrome.storage.local.get('pendingPickedFields');
  await chrome.storage.local.remove('pendingPickedFields');
  sendResponse({ fields: pendingPickedFields || [] });
  return true; // Keep channel open!
}
```

## File Structure

```
PageRelay/
├── manifest.json           # Extension definition (Manifest V3)
│                          # - Defines permissions
│                          # - Lists content scripts
│                          # - Configures service worker
│
├── utils.js               # Shared constants and utilities
│                          # - MESSAGE_TYPES (message identifiers)
│                          # - Z_INDEX (layer management)
│                          # - escapeHtml() (XSS prevention)
│                          # - matchesPattern() (URL matching)
│                          # - validateCssSelector() (selector validation)
│                          # MUST LOAD FIRST IN ALL CONTEXTS
│
├── background.js          # Service Worker (background process)
│                          # - Message router
│                          # - API communicator
│                          # - NO STATE IN VARIABLES
│                          # - Uses chrome.storage.local only
│
├── content.js             # Content Script (runs on pages)
│                          # - Extracts data using CSS selectors
│                          # - Sends to background.js
│                          # - Injects HTML from backend
│                          # - Monitors SPA navigation
│
├── picker.js              # Content Script (visual selector)
│                          # - Dormant until activated
│                          # - Creates interactive UI
│                          # - Generates CSS selectors
│                          # - Sends to background.js
│
├── popup.html             # Extension popup UI
│                          # - Configuration interface
│                          # - Field editor
│                          # - Backend URL config
│
├── popup.js               # Popup logic
│                          # - Manages UI state
│                          # - Saves configuration
│                          # - Checks for pending fields
│                          # - Triggers picker
│
├── example-backend.js     # Example Node.js backend
│                          # - Receives POST /relay
│                          # - Returns JSON with HTML
│                          # - For testing/reference
│
└── icons/                 # Extension icons
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## Message Passing

### Message Types (defined in utils.js)

```javascript
const MESSAGE_TYPES = {
  PAGE_DATA: 'PAGE_DATA',           // content → background → backend
  START_PICKER: 'START_PICKER',     // popup → content
  STOP_PICKER: 'STOP_PICKER',       // popup → content
  PICKER_DONE: 'PICKER_DONE',       // picker → background
  GET_PICKED_FIELDS: 'GET_PICKED_FIELDS' // popup → background
};
```

### Message Flow Diagrams

#### 1. Data Extraction Flow
```
┌──────────┐
│  Page    │  User visits page matching URL pattern
│  Loads   │
└────┬─────┘
     │
     ▼
┌──────────────────┐
│   content.js     │  Checks chrome.storage.sync for URL configs
│                  │  Finds matching config
└────┬─────────────┘
     │
     │ collectAndSendData()
     ▼
┌──────────────────┐
│   content.js     │  Extracts data using CSS selectors
│                  │  document.querySelector(field.selector)
└────┬─────────────┘
     │
     │ chrome.runtime.sendMessage({ type: PAGE_DATA, data })
     ▼
┌──────────────────┐
│  background.js   │  Receives PAGE_DATA message
│                  │  Gets backend URL from storage
└────┬─────────────┘
     │
     │ fetch(backendUrl, { method: POST, body: JSON.stringify(data) })
     ▼
┌──────────────────┐
│  Backend API     │  Processes data, returns JSON
│                  │  { injectHtml: "..." }
└────┬─────────────┘
     │
     │ sendResponse({ injectHtml })
     ▼
┌──────────────────┐
│   content.js     │  Receives response in callback
│                  │  injectHtml(response.injectHtml)
└──────────────────┘
```

#### 2. Visual Picker Flow
```
┌──────────┐
│  User    │  Clicks "Visual Field Picker" in popup
│          │
└────┬─────┘
     │
     ▼
┌──────────────────┐
│   popup.js       │  chrome.tabs.sendMessage(tabId, { type: START_PICKER })
│                  │  window.close()  ← Closes popup!
└────┬─────────────┘
     │
     │ chrome.tabs.sendMessage()
     ▼
┌──────────────────┐
│   picker.js      │  Listens for START_PICKER
│                  │  startPicker()
│                  │  Creates UI overlay
└────┬─────────────┘
     │
     │ User clicks elements
     ▼
┌──────────────────┐
│   picker.js      │  Collects selected elements
│                  │  Generates CSS selectors
│                  │  User clicks "Done"
└────┬─────────────┘
     │
     │ chrome.runtime.sendMessage({ type: PICKER_DONE, fields })
     ▼
┌──────────────────┐
│  background.js   │  Stores fields in chrome.storage.local
│                  │  Attempts chrome.action.openPopup() (may fail)
└────┬─────────────┘
     │
     │ User manually reopens popup
     ▼
┌──────────────────┐
│   popup.js       │  On DOMContentLoaded:
│                  │  chrome.runtime.sendMessage({ type: GET_PICKED_FIELDS })
└────┬─────────────┘
     │
     │ chrome.runtime.sendMessage()
     ▼
┌──────────────────┐
│  background.js   │  Retrieves from chrome.storage.local
│                  │  Deletes from storage
│                  │  sendResponse({ fields })
└────┬─────────────┘
     │
     │ sendResponse({ fields })
     ▼
┌──────────────────┐
│   popup.js       │  Populates form with fields
│                  │  Opens config modal
└──────────────────┘
```

## State Management

### Storage Zones

#### chrome.storage.sync
- **Purpose**: User configuration (synced across Chrome instances)
- **Data**:
  - `backendUrl`: Backend API endpoint
  - `urlConfigs`: Array of { pattern, customFields }
- **Size Limit**: 100 KB total
- **Persistence**: Permanent (until user clears)

#### chrome.storage.local
- **Purpose**: Temporary data (NOT synced)
- **Data**:
  - `pendingPickedFields`: Temporary storage for picker results
- **Size Limit**: 10 MB total
- **Persistence**: Permanent (until cleared), but local to device

### Data Flow

```
User configures URL pattern and fields
    ↓
popup.js saves to chrome.storage.sync
    ↓
User visits matching page
    ↓
content.js reads from chrome.storage.sync
    ↓
content.js extracts data
    ↓
content.js sends to background.js
    ↓
background.js reads backend URL from chrome.storage.sync
    ↓
background.js sends to backend
    ↓
Backend returns HTML
    ↓
background.js returns to content.js
    ↓
content.js injects HTML
```

## Script Loading Order

### Content Scripts (manifest.json)
```json
{
  "content_scripts": [{
    "matches": ["<all_urls>"],
    "js": [
      "utils.js",    // 1. MUST be first (constants)
      "content.js",  // 2. Data extraction (uses utils)
      "picker.js"    // 3. Visual selector (uses utils)
    ],
    "run_at": "document_idle"  // After DOM is ready
  }]
}
```

### Popup (popup.html)
```html
<script src="utils.js"></script>   <!-- 1. MUST be first -->
<script src="popup.js"></script>   <!-- 2. Uses utils -->
```

### Background (manifest.json)
```json
{
  "background": {
    "service_worker": "background.js"  // Contains own MESSAGE_TYPES copy
  }
}
```

**Note**: background.js has its own copy of MESSAGE_TYPES because it can't import from utils.js (service workers have different module loading).

## Common Pitfalls

### Pitfall 1: Forgetting return true

❌ **Bug:**
```javascript
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  fetch(url).then(data => {
    sendResponse({ data }); // Won't work!
  });
  // Missing: return true;
});
```

**Error**: "Uncaught Error: The message port closed before a response was received."

✅ **Fix:**
```javascript
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  fetch(url).then(data => {
    sendResponse({ data });
  });
  return true; // ← Keeps channel open
});
```

### Pitfall 2: Service Worker State

❌ **Bug:**
```javascript
// background.js
let config = null;

chrome.runtime.onMessage.addListener(async (msg) => {
  if (msg.type === 'SAVE_CONFIG') {
    config = msg.config; // LOST on service worker restart!
  }
});
```

✅ **Fix:**
```javascript
// background.js
chrome.runtime.onMessage.addListener(async (msg) => {
  if (msg.type === 'SAVE_CONFIG') {
    await chrome.storage.sync.set({ config: msg.config }); // PERSISTENT
  }
});
```

### Pitfall 3: Script Load Order

❌ **Bug:**
```json
{
  "content_scripts": [{
    "js": ["content.js", "utils.js"]  // WRONG ORDER
  }]
}
```

**Error**: "ReferenceError: MESSAGE_TYPES is not defined"

✅ **Fix:**
```json
{
  "content_scripts": [{
    "js": ["utils.js", "content.js"]  // CORRECT ORDER
  }]
}
```

### Pitfall 4: Popup Closure

❌ **Bug:**
```javascript
// picker.js
function finishPicker() {
  // Try to send directly to popup
  chrome.runtime.sendMessage({ type: 'PICKER_DONE' }); // Popup is closed!
}
```

✅ **Fix:**
```javascript
// picker.js
function finishPicker() {
  // Send to background, which stores in chrome.storage.local
  chrome.runtime.sendMessage({ type: 'PICKER_DONE', fields });
}

// background.js
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'PICKER_DONE') {
    chrome.storage.local.set({ pendingPickedFields: msg.fields });
  }
});

// popup.js - checks on open
chrome.runtime.sendMessage({ type: 'GET_PICKED_FIELDS' }, (response) => {
  if (response.fields) populateFields(response.fields);
});
```

### Pitfall 5: Restricted URLs

❌ **Bug:**
```javascript
// Trying to inject on chrome:// pages
chrome.tabs.sendMessage(tabId, { type: 'START_PICKER' });
```

**Error**: "Cannot access contents of url 'chrome://extensions/'. Extension manifest must request permission to access this host."

✅ **Fix:**
```javascript
// Check URL first
if (isRestrictedUrl(tab.url)) {
  alert('Cannot use picker on restricted pages');
  return;
}
chrome.tabs.sendMessage(tabId, { type: 'START_PICKER' });
```

## Security Considerations

### 1. XSS Prevention

Always escape HTML when inserting user-generated content:

✅ **CORRECT:**
```javascript
fieldDiv.innerHTML = `
  <input value="${escapeHtml(userInput)}">
`;
```

❌ **WRONG:**
```javascript
fieldDiv.innerHTML = `
  <input value="${userInput}">  // XSS vulnerability!
`;
```

### 2. CSS Selector Validation

Validate selectors before saving:

```javascript
function validateCssSelector(selector) {
  try {
    document.createDocumentFragment().querySelector(selector);
    return { valid: true };
  } catch (e) {
    return { valid: false, error: e.message };
  }
}
```

### 3. Backend Response Sanitization

**CRITICAL**: Your backend should NEVER return untrusted user content in `injectHtml` without sanitization!

❌ **DANGEROUS:**
```javascript
// backend.js
app.post('/relay', (req, res) => {
  res.json({
    injectHtml: `<div>${req.body.userSubmittedContent}</div>` // XSS!
  });
});
```

✅ **SAFE:**
```javascript
// backend.js
const escapeHtml = (text) => { /* ... */ };

app.post('/relay', (req, res) => {
  res.json({
    injectHtml: `<div>${escapeHtml(req.body.userSubmittedContent)}</div>`
  });
});
```

### 4. URL Pattern Matching

Use specific patterns to avoid unintended activation:

✅ **GOOD:**
```
https://example.com/products/*
```

❌ **TOO BROAD:**
```
*://*/*  // Matches EVERY page!
```

## Performance Considerations

### 1. Service Worker Lifecycle

Service workers are designed to terminate when idle. This is NORMAL and EXPECTED:

```
[Active] → (No messages for 30s) → [Terminated]
         → (New message arrives) → [Restarted]
```

**Design Principle**: Treat service workers as stateless message handlers.

### 2. Storage Quotas

- `chrome.storage.sync`: 100 KB limit, ~8 KB per item
- `chrome.storage.local`: 10 MB limit

**Best Practice**: Clear temporary data after use:

```javascript
// Get and immediately clear
const { pendingFields } = await chrome.storage.local.get('pendingFields');
await chrome.storage.local.remove('pendingFields');
```

### 3. Message Passing Overhead

Each message has serialization overhead. For large data:

❌ **INEFFICIENT:**
```javascript
// Sending large image data through messages
chrome.runtime.sendMessage({ type: 'IMAGE', data: largeBase64Image });
```

✅ **BETTER:**
```javascript
// Extract URL only, let backend fetch
chrome.runtime.sendMessage({ type: 'IMAGE', url: imageUrl });
```

## Debugging Guide

### Console Locations

1. **Popup Console**: Right-click extension icon → "Inspect popup"
2. **Background Console**: `chrome://extensions/` → "service worker"
3. **Content Console**: F12 on target page

### Log Prefixes

All logs are prefixed for easy filtering:

```javascript
console.log('[Background] Message received');  // background.js
console.log('[Popup] Configuration saved');    // popup.js
console.log('[Content] Data extracted');       // content.js
console.log('[Picker] Element selected');      // picker.js
```

### Chrome DevTools Filtering

In console, filter by:
- `[Background]` - See only background logs
- `[Content]` - See only content logs
- `PageRelay` - See all extension logs

## Testing Strategy

### Unit Testing
- Test utility functions in isolation
- Test CSS selector generation
- Test URL pattern matching

### Integration Testing
1. Load extension
2. Configure backend URL
3. Create URL configuration
4. Visit matching page
5. Verify data extraction
6. Verify backend reception
7. Verify HTML injection

### Edge Cases
- Service worker restart during operation
- Popup closed mid-configuration
- SPA navigation
- Restricted URLs
- Invalid CSS selectors
- Backend timeout/error
- Network offline

## Version History

### v1.0.0 (Initial Release)
- Manifest V3 architecture
- Visual field picker
- CSS selector-based extraction
- Backend integration
- HTML injection
- SPA support
- Service worker state management

---

**Questions?** Check the inline code comments - every file is heavily documented!
