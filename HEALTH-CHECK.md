# PageRelay Extension - Health Check Guide

Simple manual testing to verify the extension is working correctly.

## Quick Health Check (5 Minutes)

### ✅ Test 1: Extension Loads
1. Open Chrome/Edge
2. Go to `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked"
5. Select this directory
6. **Expected:** Extension appears in list, no errors

### ✅ Test 2: JSON Config Import
1. Click extension icon in toolbar
2. Click "📥 Import Config"
3. Select `configs/example-config.json`
4. **Expected:** Success message appears
5. **Expected:** URL configurations appear in list

### ✅ Test 3: JSON Config Export
1. Open extension popup
2. Click "📤 Export Config"
3. **Expected:** Downloads a `.json` file
4. Open the file in text editor
5. **Expected:** Valid JSON with `backendUrl` and `urlConfigs`

### ✅ Test 4: Manual Configuration
1. Open extension popup
2. Enter backend URL: `http://localhost:3000/relay`
3. Click "Save Backend URL"
4. **Expected:** Success message
5. Click "Add URL Configuration"
6. Enter URL Pattern: `https://example.com/*`
7. Add a field:
   - Name: `title`
   - Selector: `h1`
   - Attribute: `textContent`
8. Click "Save Configuration"
9. **Expected:** Configuration appears in list

### ✅ Test 5: Data Extraction
1. Start example backend:
   ```bash
   npm start
   ```
2. Configure extension to extract from a website:
   - Backend URL: `http://localhost:3000/relay`
   - URL Pattern: `https://example.com/*`
   - Field: `title`, selector: `h1`, attribute: `textContent`
3. Visit `https://example.com`
4. **Expected:** Backend console shows received data
5. **Expected:** Browser console (F12) shows extraction logs

---

## Detailed Health Checks

### Backend Connection Test

**Start Backend:**
```bash
npm start
```

**Expected Output:**
```
╔═══════════════════════════════════════════════════════╗
║                                                       ║
║         PageRelay Example Backend Server             ║
║                                                       ║
╚═══════════════════════════════════════════════════════╝

🚀 Server running on: http://localhost:3000
📋 Dashboard: http://localhost:3000/
💚 Health check: http://localhost:3000/health
📡 Relay endpoint: http://localhost:3000/relay
```

**Test Health Endpoint:**
```bash
curl http://localhost:3000/health
```

**Expected Response:**
```json
{"status":"ok"}
```

---

### Visual Picker Test

1. Open extension popup
2. Click "Add URL Configuration"
3. Click "Visual Field Picker"
4. **Expected:** Popup closes, overlay appears on page
5. Hover over elements
6. **Expected:** Elements highlight in blue
7. Click an element
8. **Expected:** Field is added with auto-generated selector
9. Return to popup
10. **Expected:** Picked field appears in configuration

---

### Storage Test

**Check extension storage:**

1. Open extension popup
2. Press F12 to open DevTools
3. Go to "Console" tab
4. Run:
   ```javascript
   chrome.storage.sync.get(['backendUrl', 'urlConfigs'], console.log)
   ```
5. **Expected:** Shows current configuration

**Clear storage (if needed):**
```javascript
chrome.storage.sync.clear(() => console.log('Storage cleared'))
```

---

## Common Issues & Solutions

### Issue: Extension doesn't load
**Check:**
- Manifest.json exists
- No syntax errors in manifest
- All required files present

**Fix:**
- Check browser console for errors
- Reload extension in `chrome://extensions/`

---

### Issue: Import config doesn't work
**Check:**
- JSON file is valid (use JSONLint.com)
- File has `.json` extension
- Contains `backendUrl` and `urlConfigs`

**Fix:**
- Validate JSON against `configs/config-schema.json`
- Check browser console for validation errors

---

### Issue: No data extracted
**Check:**
- URL pattern matches page URL
- Selectors exist on page (test in DevTools)
- Backend is running
- Correct attribute selected

**Debug:**
1. Open page DevTools (F12)
2. Console tab
3. Look for `[Content]` log messages
4. Check if selectors match: `document.querySelector('your-selector')`

---

### Issue: Backend doesn't receive data
**Check:**
- Backend URL is correct in extension
- Backend server is running
- No CORS errors in console
- Backend logs show no errors

**Debug:**
1. Check backend console for incoming requests
2. Check browser Network tab for failed requests
3. Verify backend URL in extension matches actual server

---

## Console Debugging

### Extension Console Locations

**Popup Console:**
- Right-click extension icon
- Select "Inspect popup"
- Console tab

**Background Script Console:**
- Go to `chrome://extensions/`
- Find PageRelay
- Click "service worker" link
- Console opens

**Content Script Console:**
- Open page where extension runs (F12)
- Console tab
- Look for `[Content]` prefixed messages

### Log Prefixes

- `[Popup]` - Configuration UI
- `[Background]` - Service worker
- `[Content]` - Data extraction
- `[Picker]` - Visual field picker

---

## Health Check Checklist

```
□ Extension loads without errors
□ Popup opens correctly
□ Can import JSON config
□ Can export JSON config
□ Can manually create config
□ Backend server starts
□ Data extraction works
□ Backend receives data
□ Visual picker works
□ No console errors
```

---

## Performance Check

### Expected Behavior:
- **Config import:** < 1 second
- **Config export:** < 1 second
- **Page load impact:** < 100ms
- **Data extraction:** < 500ms

### Monitor Performance:
```javascript
// In content script console
console.time('extraction');
// ... extraction happens ...
console.timeEnd('extraction');
```

---

## Quick Fixes

### Reset Extension:
```javascript
// Clear all storage
chrome.storage.sync.clear(() => {
  chrome.storage.local.clear(() => {
    console.log('Extension reset');
    location.reload();
  });
});
```

### Reload Extension:
1. Go to `chrome://extensions/`
2. Find PageRelay
3. Click refresh icon

### Check for Updates:
```bash
git pull
npm install
```

---

## Summary

**Minimum Working Test:**
1. Load extension ✓
2. Import `configs/example-config.json` ✓
3. Start backend: `npm start` ✓
4. Visit matching URL ✓
5. Check backend logs for data ✓

**If all 5 steps work, extension is healthy! 🎉**

---

## Need Help?

Check these files for more info:
- [README.md](README.md) - Main documentation
- [CONFIG-FORMAT.md](CONFIG-FORMAT.md) - JSON config details
- [JSON-CONFIG-GUIDE.md](JSON-CONFIG-GUIDE.md) - Config quick start
- [configs/README.md](configs/README.md) - Config examples
