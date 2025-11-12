# PageRelay Quick Start Guide

Get up and running with PageRelay in 5 minutes!

## Step 1: Load the Extension (2 minutes)

1. Open Chrome/Edge browser
2. Navigate to `chrome://extensions/` (or `edge://extensions/`)
3. Enable **"Developer mode"** (toggle in top-right corner)
4. Click **"Load unpacked"**
5. Select this `PageRelay` folder
6. ✅ You should see the PageRelay extension icon appear

## Step 2: Start the Example Backend (1 minute)

Open a terminal in this directory and run:

```bash
# Install dependencies (first time only)
npm install

# Start the backend server
npm start
```

You should see:
```
🚀 Server running on: http://localhost:3000
📡 Relay endpoint: http://localhost:3000/relay
```

**Keep this terminal open** - you'll see data arrive here!

## Step 3: Configure the Extension (2 minutes)

### Set Backend URL

1. Click the PageRelay extension icon
2. Enter backend URL: `http://localhost:3000/relay`
3. Click **"Save Backend URL"**

### Create Your First Configuration (Using GitHub as Example)

1. Click **"Add URL Configuration"**
2. Enter URL pattern: `https://github.com/*/*`
3. Click **"Visual Field Picker"**
4. The popup closes - you'll see a blue picker panel appear on the page
5. Click on elements you want to extract (try the repository name, description, star count)
6. Click **"Done"** in the picker panel
7. The popup reopens with your selected fields
8. Click **"Save Configuration"**

## Step 4: Test It! (30 seconds)

1. Open or refresh a GitHub repository page (e.g., `https://github.com/microsoft/vscode`)
2. Watch your terminal - you should see the extracted data!
3. A notification should appear on the page showing success!

## What's Happening?

```
┌─────────────┐
│   GitHub    │  ← You visit the page
│     Page    │
└──────┬──────┘
       │
       │ (1) PageRelay extracts data using your CSS selectors
       ↓
┌─────────────────┐
│   PageRelay     │
│   Extension     │
└──────┬──────────┘
       │
       │ (2) Sends JSON to backend
       ↓
┌─────────────────┐
│  Your Backend   │  ← http://localhost:3000/relay
│  (Node.js)      │
└──────┬──────────┘
       │
       │ (3) Returns HTML to inject
       ↓
┌─────────────────┐
│  Notification   │  ← Appears on the GitHub page
│  on Page        │
└─────────────────┘
```

## Example: Extracting Product Data

Let's extract data from an e-commerce site:

### Configuration:
- **URL Pattern**: `https://www.amazon.com/*/dp/*`
- **Fields**:
  - `product_title` → `#productTitle` → textContent
  - `price` → `.a-price-whole` → textContent
  - `rating` → `.a-icon-star-small` → textContent
  - `image` → `#landingImage` → src

### What You'll Get:
```json
{
  "url": "https://www.amazon.com/...",
  "title": "Product Page Title",
  "timestamp": "2025-11-12T10:30:00.000Z",
  "fields": {
    "product_title": "Amazing Product Name",
    "price": "$29.99",
    "rating": "4.5 out of 5 stars",
    "image": "https://..."
  }
}
```

## Common URL Patterns

| Website | Pattern | What It Matches |
|---------|---------|----------------|
| GitHub Repos | `https://github.com/*/*` | Any repository |
| GitHub Issues | `https://github.com/*/issues/*` | Any issue |
| Reddit Posts | `https://www.reddit.com/r/*/comments/*` | Any post |
| Amazon Products | `https://www.amazon.com/*/dp/*` | Any product |
| All Sites | `*://*/*` | Every page (use carefully!) |

## Tips for Success

### ✅ DO:
- Start with the Visual Field Picker (it's easier!)
- Test on one website first
- Check browser console for errors (F12)
- Use specific URL patterns
- Keep the backend terminal open to see incoming data

### ❌ DON'T:
- Use on restricted pages (chrome://, extension pages)
- Create overly broad patterns without testing
- Forget to save your configuration
- Close the backend server while testing

## Debugging

### Extension Not Working?

**Check DevTools Consoles:**

1. **Popup Console**: Right-click extension icon → "Inspect popup"
2. **Background Console**: Go to `chrome://extensions/` → Click "service worker"
3. **Page Console**: Press F12 on the target page

Look for messages prefixed with:
- `[Popup]` - Configuration UI
- `[Background]` - Service worker
- `[Content]` - Data extraction
- `[Picker]` - Visual selector

### Common Issues:

**"Error starting picker"**
- You're on a restricted page (chrome://, extension pages)
- Refresh the page and try again

**"No matching configuration"**
- Your URL pattern doesn't match the current page
- Check the pattern uses correct wildcards

**"Backend URL not configured"**
- Set the backend URL in the extension popup

**No data in terminal**
- Check the backend is running
- Verify the URL pattern matches
- Check browser console for errors

## Next Steps

Now that you have the basics working:

1. **Try Different Websites**: Create configurations for your favorite sites
2. **Customize the Backend**: Edit `example-backend.js` to process data differently
3. **Build Your Integration**: Send data to your database, API, or service
4. **Automate Workflows**: Use the extracted data to trigger actions

## Need Help?

- Check the full [README.md](README.md) for detailed documentation
- Look at `example-backend.js` for backend implementation details
- Review the code - it's heavily commented!
- Check console logs - they're very detailed

## Architecture Reference

### File Loading Order:
```
1. manifest.json defines everything
2. background.js (service worker) starts
3. On page load:
   - utils.js loads first (constants)
   - content.js loads (data extraction)
   - picker.js loads (visual selector)
4. When you click extension icon:
   - popup.html opens
   - utils.js loads first
   - popup.js loads (UI logic)
```

### Message Flow:
```
Popup -----(runtime.sendMessage)-----> Background
Content ---(runtime.sendMessage)-----> Background
Background --(tabs.sendMessage)------> Content
Picker -----(runtime.sendMessage)-----> Background -----> Popup
```

### Storage:
- `chrome.storage.sync`: User config (backend URL, URL configs)
- `chrome.storage.local`: Temporary data (picked fields between popup closes)

## Success Checklist

- [ ] Extension loaded and icon visible
- [ ] Backend running on http://localhost:3000
- [ ] Backend URL configured in extension
- [ ] At least one URL configuration created
- [ ] Tested on a matching page
- [ ] Data appears in backend terminal
- [ ] Notification appears on page

**All checked?** 🎉 Congratulations! You're ready to build amazing automations!

---

**Pro Tip**: The Visual Field Picker is the killer feature - use it to quickly set up configurations without writing CSS selectors manually!
