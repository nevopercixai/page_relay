# JSON Configuration - Quick Start Guide

🎉 **NEW:** Configure PageRelay extension using JSON files!

---

## Why JSON Configuration?

### ✅ Benefits

- **Instant Setup** - Load complete configuration in seconds
- **Version Control** - Track configuration changes in git
- **Team Sharing** - Share configs with teammates
- **Testing** - Pre-configure extension for automated tests
- **Backup** - Easy backup and restore
- **Multiple Environments** - Switch between dev/staging/prod instantly

### 📊 Speed Comparison

| Method | Time to Configure |
|--------|-------------------|
| Manual UI | ~2-5 minutes |
| JSON Import | ~5 seconds |
| JSON in Tests | Instant |

---

## Quick Start

### 1. Export Current Configuration

1. Configure extension via UI (if you haven't already)
2. Open extension popup
3. Click "📤 Export Config"
4. Save the `.json` file

### 2. Import Configuration

1. Open extension popup
2. Click "📥 Import Config"
3. Select your `.json` file
4. Done! Extension is configured

### 3. Use in Tests

```javascript
const { loadConfigFromFile } = require('./helpers/extension-helpers');

test('my test', async ({ page }) => {
  await loadConfigFromFile(page, extensionId, 'configs/test-config.json');
  // Extension is now configured!
});
```

---

## Configuration Format

### Minimal Example

```json
{
  "backendUrl": "http://localhost:3000/relay",
  "urlConfigs": [
    {
      "urlPattern": "https://example.com/*",
      "fields": [
        {
          "name": "title",
          "selector": "h1",
          "attribute": "textContent"
        }
      ]
    }
  ]
}
```

### Complete Example

See [configs/example-config.json](configs/example-config.json)

---

## Use Cases

### 🧪 Testing

**Before JSON Config:**
```javascript
test('my test', async ({ page }) => {
  // 20+ lines of UI interaction code
  const popup = await openExtensionPopup(page, extensionId);
  await popup.fill('#backendUrl', 'http://localhost:3001/relay');
  await popup.click('#saveBackendBtn');
  await popup.fill('#urlPattern', 'http://localhost:3002/*');
  // ... 15 more lines ...
});
```

**With JSON Config:**
```javascript
test('my test', async ({ page }) => {
  await loadConfigFromFile(page, extensionId, 'configs/test-config.json');
  // Done! 1 line vs 20+ lines
});
```

### 👥 Team Collaboration

```bash
# Team member 1 creates config
git add configs/project-config.json
git commit -m "Add project configuration"
git push

# Team member 2 uses it
git pull
# Import configs/project-config.json in extension
```

### 🔄 Multiple Environments

```
configs/
  ├── dev.local.json       # Local: localhost:3000
  ├── staging.local.json   # Staging: staging.api.com
  └── prod.local.json      # Production: api.example.com
```

Switch environments by importing different config files!

### 💾 Backup & Restore

```bash
# Backup
Click "Export Config" → Save to configs/backup-$(date).json

# Restore
Click "Import Config" → Select backup file
```

---

## File Locations

```
your-project/
├── configs/
│   ├── README.md              # Configuration docs
│   ├── config-schema.json     # JSON schema
│   ├── example-config.json    # Example (committed)
│   ├── test-config.json       # For tests (committed)
│   ├── dev.local.json         # Your dev config (ignored)
│   ├── staging.local.json     # Your staging config (ignored)
│   └── prod.local.json        # Your prod config (ignored)
```

**Committed to Git:**
- ✅ `example-config.json`
- ✅ `test-config.json`
- ✅ `config-schema.json`

**Ignored by Git** (`.gitignore`):
- ❌ `*.local.json`
- ❌ `dev.json`, `staging.json`, `prod.json`

---

## Testing Examples

### Example 1: Basic Test

```javascript
const { test, expect } = require('@playwright/test');
const { getExtensionId, loadConfigFromFile } = require('./helpers/extension-helpers');

test('should extract product data', async ({ page, context }) => {
  const extensionId = await getExtensionId(page);

  // Load config (instant!)
  await loadConfigFromFile(page, extensionId, 'configs/test-config.json');

  // Test your functionality
  const testPage = await context.newPage();
  await testPage.goto('http://localhost:3002/products');

  // Verify extraction
  const response = await fetch('http://localhost:3001/test/data');
  const data = await response.json();

  expect(data.count).toBeGreaterThan(0);
});
```

### Example 2: Multiple Configs

```javascript
test.describe('Multi-site extraction', () => {
  test('should extract from site A', async ({ page }) => {
    await loadConfigFromFile(page, extensionId, 'configs/site-a.json');
    // test site A...
  });

  test('should extract from site B', async ({ page }) => {
    await loadConfigFromFile(page, extensionId, 'configs/site-b.json');
    // test site B...
  });
});
```

### Example 3: Inline Config

```javascript
const { loadConfig } = require('./helpers/extension-helpers');

test('should use inline config', async ({ page }) => {
  await loadConfig(page, extensionId, {
    backendUrl: 'http://localhost:3001/relay',
    urlConfigs: [{
      urlPattern: 'http://localhost:3002/*',
      fields: [
        { name: 'title', selector: 'h1', attribute: 'textContent' }
      ]
    }]
  });

  // test...
});
```

---

## VS Code Integration

Add to your `*.json` config files for autocomplete:

```json
{
  "$schema": "./config-schema.json",
  "backendUrl": "...",
  "urlConfigs": [...]
}
```

Now VS Code will:
- ✅ Provide autocomplete
- ✅ Validate structure
- ✅ Show inline errors
- ✅ Suggest valid values

---

## Validation

### Online Validation

1. Go to https://www.jsonschemavalidator.net/
2. Paste `config-schema.json` (left panel)
3. Paste your config (right panel)
4. Check for errors

### Command Line Validation

```bash
# Using ajv-cli (install: npm install -g ajv-cli)
ajv validate -s configs/config-schema.json -d configs/my-config.json
```

### In Extension

The extension automatically validates when you import. You'll see:

✅ **Valid:** "Configuration imported successfully!"
❌ **Invalid:** "Invalid configuration: [error details]"

---

## Common Patterns

### Pattern: Environment Variables

```json
{
  "backendUrl": "${BACKEND_URL}",
  "urlConfigs": [...]
}
```

**Note:** Extension doesn't currently support variable substitution, but you can use a build script:

```javascript
// build-config.js
const fs = require('fs');
const template = JSON.parse(fs.readFileSync('config.template.json'));
template.backendUrl = process.env.BACKEND_URL;
fs.writeFileSync('config.json', JSON.stringify(template, null, 2));
```

### Pattern: Config Inheritance

```javascript
// base-config.json
{
  "backendUrl": "http://localhost:3000/relay",
  "urlConfigs": [...]
}

// Override in code
const baseConfig = require('./configs/base-config.json');
const testConfig = {
  ...baseConfig,
  backendUrl: 'http://localhost:3001/relay'
};
await loadConfig(page, extensionId, testConfig);
```

---

## Troubleshooting

### Import Doesn't Work

1. **Check file extension** - Must be `.json`
2. **Validate JSON syntax** - Use JSONLint.com
3. **Check console** - Open DevTools → Console tab
4. **Verify schema** - Compare with `example-config.json`

### Fields Not Extracting

1. **Check URL pattern** - Must match page URL
2. **Test selectors** - In DevTools: `document.querySelector('selector')`
3. **Verify attributes** - Use correct attribute for element type
4. **Check logs** - Look for extraction errors in console

### "Invalid Configuration" Error

1. **Read error message** - Shows specific issue
2. **Check required fields** - `backendUrl` and `urlConfigs`
3. **Validate field names** - Only alphanumeric, underscore, hyphen
4. **Check URL format** - Must start with `http://` or `https://`

---

## Learn More

- **Full Documentation:** [CONFIG-FORMAT.md](CONFIG-FORMAT.md)
- **Configuration Schema:** [configs/config-schema.json](configs/config-schema.json)
- **Examples:** [configs/](configs/)
- **Testing Guide:** [TESTING.md](TESTING.md)
- **Test Example:** [tests/config-example.spec.js](tests/config-example.spec.js)

---

## Next Steps

1. ✅ Try exporting your current config
2. ✅ Create a `dev.local.json` for development
3. ✅ Use JSON configs in your tests
4. ✅ Share configs with your team
5. ✅ Set up environment-specific configs

**Happy configuring! 🚀**
