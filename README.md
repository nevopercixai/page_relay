# PageRelay - Chrome Extension (Manifest V3)

A powerful Chrome extension that extracts data from web pages using configurable CSS selectors, sends it to a backend API, and can inject dynamic HTML responses.

## Features

- **Visual Field Picker**: Click on page elements to automatically generate CSS selectors
- **Configurable URL Patterns**: Set up different extraction rules for different websites using glob patterns
- **CSS Selector-based Extraction**: Extract text, links, images, and other data using CSS selectors
- **Backend Integration**: Send extracted data to your backend API
- **Dynamic HTML Injection**: Inject HTML responses from your backend into the page
- **Manifest V3 Compatible**: Built with modern Chrome extension standards
- **Service Worker Architecture**: Proper state management that survives service worker restarts
- **SPA Support**: Automatically detects URL changes in single-page applications

## Architecture Highlights

### Critical Design Decisions

1. **Service Worker State Management**
   - Never uses variables in background.js (service workers can terminate unpredictably)
   - Always uses `chrome.storage.local` for temporary data
   - Uses `chrome.storage.sync` for user configuration

2. **Script Loading Order**
   - `utils.js` loads first everywhere (contains shared constants)
   - All MESSAGE_TYPES and Z_INDEX constants are in utils.js

3. **Message Passing Architecture**
   - Content scripts → Background: `chrome.runtime.sendMessage()`
   - Background → Content scripts: `chrome.tabs.sendMessage(tabId, ...)`
   - Always returns `true` from async message listeners

## Installation

### Load Unpacked Extension

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top-right corner)
3. Click "Load unpacked"
4. Select the `PageRelay` directory (this folder)

### Verify Installation

1. You should see the PageRelay icon in your extensions toolbar
2. Click the icon to open the configuration popup
3. Check the browser console for any errors

## Configuration

### 1. Set Backend URL

1. Click the PageRelay extension icon
2. Enter your backend URL (e.g., `https://api.example.com/relay`)
3. Click "Save Backend URL"

### 2. Create URL Configuration

#### Option A: Using Visual Field Picker (Recommended)

1. Navigate to the target webpage
2. Click the PageRelay extension icon
3. Click "Add URL Configuration"
4. Click "Visual Field Picker" button
5. The popup will close and you'll see a blue picker panel on the page
6. Click on page elements you want to extract (they will highlight on hover)
7. Click "Done" when finished
8. The popup will reopen with fields pre-populated
9. Set the URL pattern (e.g., `https://example.com/*`)
10. Click "Save Configuration"

#### Option B: Manual Configuration

1. Click the PageRelay extension icon
2. Click "Add URL Configuration"
3. Enter a URL pattern (e.g., `https://github.com/*/issues/*`)
4. Click "Add Field Manually"
5. Enter field name, CSS selector, and attribute type
6. Click "Save Configuration"

### URL Pattern Examples

- `https://example.com/*` - Matches all pages on example.com
- `https://example.com/products/*` - Matches all product pages
- `*://example.com/*` - Matches both HTTP and HTTPS
- `https://*.example.com/*` - Matches all subdomains

### CSS Selector Examples

| What to Extract | Selector Example | Attribute |
|----------------|------------------|-----------|
| Page title | `h1.title` | textContent |
| Product price | `.price span` | textContent |
| Product image | `img.product-image` | src |
| Product link | `a.product-link` | href |
| Input value | `input#quantity` | value |
| Meta description | `meta[name="description"]` | content |

## Backend API

### Request Format

Your backend will receive POST requests with the following JSON structure:

```json
{
  "url": "https://example.com/page",
  "title": "Page Title",
  "timestamp": "2025-11-12T10:30:00.000Z",
  "fields": {
    "fieldName1": "extracted value 1",
    "fieldName2": "extracted value 2",
    "price": "$29.99",
    "link": "https://example.com/product/123"
  }
}
```

### Response Format

Your backend should respond with JSON:

```json
{
  "message": "Data received successfully",
  "injectHtml": "<div style='padding: 10px; background: #4285f4; color: white;'>Custom message injected by PageRelay</div>"
}
```

The `injectHtml` field is optional. If provided, the HTML will be injected at the top of the page.

### Example Backend (Node.js/Express)

```javascript
const express = require('express');
const app = express();

app.use(express.json());

app.post('/relay', (req, res) => {
  console.log('Received data:', req.body);

  // Process the extracted data
  const { url, title, fields } = req.body;

  // Send response with optional HTML injection
  res.json({
    message: 'Data received successfully',
    injectHtml: `
      <div style="
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px;
        background: #4285f4;
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 999999;
      ">
        <strong>PageRelay:</strong> Data sent successfully!
        <button
          data-pagerelay-close
          style="margin-left: 10px; background: white; color: #4285f4; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer;"
        >
          Close
        </button>
      </div>
    `
  });
});

app.listen(3000, () => {
  console.log('Backend running on http://localhost:3000');
});
```

## HTML Injection Features

### Close Buttons

Add `data-pagerelay-close` attribute to any button to make it close the injected content:

```html
<button data-pagerelay-close>Close</button>
```

### Action Buttons

Add `data-pagerelay-action` attribute to trigger custom actions:

```html
<button data-pagerelay-action="refresh">Refresh Data</button>
```

## File Structure

```
PageRelay/
├── manifest.json          # Extension manifest (Manifest V3)
├── background.js          # Service worker (NO state in variables!)
├── content.js            # Page interaction and data extraction
├── picker.js             # Visual field selector
├── popup.html            # Configuration UI
├── popup.js              # Popup logic
├── utils.js              # Shared constants and functions
├── icons/                # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md             # This file
```

## Development

### Debugging

**Popup Console:**
- Right-click the extension icon → "Inspect popup"

**Background Service Worker Console:**
- Go to `chrome://extensions/`
- Click "Inspect views: service worker" under PageRelay

**Content Script Console:**
- Open DevTools on the target page (F12)
- Look for `[Content]`, `[Picker]` prefixed console messages

### Console Logging

All scripts include detailed console logging:
- `[Background]` - Background service worker messages
- `[Popup]` - Popup UI messages
- `[Content]` - Content script messages
- `[Picker]` - Visual picker messages

### Common Issues

**"Error starting picker. Try refreshing the page."**
- The page may be restricted (chrome://, extension pages)
- Try refreshing the page and starting the picker again

**"Backend URL not configured"**
- Set the backend URL in the extension popup

**"No matching configuration for: [url]"**
- The current page URL doesn't match any configured URL patterns
- Check your URL patterns in the configuration

**Service worker inactive**
- This is normal - service workers can terminate when idle
- State is preserved in chrome.storage.local
- Click the extension icon to reactivate

## Security Considerations

- Always validate and sanitize data on your backend
- Be cautious with HTML injection - ensure your backend doesn't return untrusted content
- The extension escapes user input using `escapeHtml()` function
- CSS selectors are validated before saving

## Testing Checklist

- [ ] Visual picker works and generates valid selectors
- [ ] Picked fields appear in popup configuration
- [ ] Fields persist when popup closes and reopens
- [ ] URL pattern matching works with wildcards
- [ ] Data extraction works with configured selectors
- [ ] Backend communication succeeds
- [ ] HTML injection works and is properly styled
- [ ] Extension survives service worker restart
- [ ] Error messages are clear and actionable
- [ ] Works on single-page applications (SPAs)

## Advanced Features

### Single-Page Application Support

The extension automatically detects URL changes in SPAs by:
- Listening to `popstate` events
- Intercepting `history.pushState` and `history.replaceState`
- Using MutationObserver to detect DOM changes

### Multiple Attribute Types

The extension supports extracting various HTML attributes:
- `textContent` - Element text content
- `innerText` - Element inner text
- `href` - Link URLs
- `src` - Image/script sources
- `value` - Form input values

## License

MIT License - Feel free to modify and use for your projects.

## Support

For issues, questions, or feature requests, please check the console logs first (all scripts include detailed logging with prefixes like `[Background]`, `[Content]`, etc.).

## Future Enhancements

Possible improvements:
- Export/import configurations
- Multiple backend endpoints per configuration
- Conditional data extraction
- Scheduled data extraction
- Data transformation rules
- Chrome storage quota management
- Rate limiting
- Retry logic for failed requests
