# Configuration Files

This directory contains JSON configuration files for the PageRelay extension.

## File Types

- **`config-schema.json`** - JSON schema definition for validation
- **`example-config.json`** - Example configuration for general use
- **`test-config.json`** - Configuration optimized for testing
- **`*.local.json`** - Your personal configs (ignored by git)

## Usage

### Option 1: Import via Extension UI

1. Open the PageRelay extension popup
2. Click "Import Config" button
3. Select a `.json` file
4. Configuration is loaded instantly

### Option 2: Use in Tests

```javascript
const { loadConfigFromFile } = require('./helpers/extension-helpers');

test('my test', async ({ page }) => {
  await loadConfigFromFile(page, extensionId, 'configs/test-config.json');
  // Extension is now configured!
});
```

### Option 3: Export Current Config

1. Configure extension via UI
2. Click "Export Config" button
3. Save as `.json` file
4. Share with team or use in tests

## Configuration Format

```json
{
  "backendUrl": "http://localhost:3000/relay",
  "urlConfigs": [
    {
      "urlPattern": "https://example.com/*",
      "fields": [
        {
          "name": "field_name",
          "selector": ".css-selector",
          "attribute": "textContent"
        }
      ]
    }
  ]
}
```

### Fields

#### `backendUrl` (required)
- Type: string
- Format: URL starting with `http://` or `https://`
- Example: `"http://localhost:3000/relay"`

#### `urlConfigs` (required)
- Type: array of URL configuration objects
- Minimum: 1 configuration

#### URL Configuration Object

**`urlPattern`** (required)
- Type: string
- Supports `*` wildcard for matching
- Examples:
  - `"https://example.com/*"` - Matches all pages on example.com
  - `"https://*.example.com/products/*"` - Matches product pages on any subdomain
  - `"http://localhost:3002/*"` - Matches local test pages

**`fields`** (required)
- Type: array of field objects
- Minimum: 1 field

#### Field Object

**`name`** (required)
- Type: string
- Pattern: `^[a-zA-Z0-9_-]+$` (alphanumeric, underscore, hyphen)
- Used as key in extracted data
- Example: `"product_title"`

**`selector`** (required)
- Type: string
- Valid CSS selector
- Example: `"#product-title"`, `".price"`, `"h1.title"`

**`attribute`** (required)
- Type: string
- Valid values:
  - `"textContent"` - Element's text content (most common)
  - `"innerText"` - Element's visible text
  - `"href"` - Link URL
  - `"src"` - Image/script source
  - `"value"` - Input field value
  - `"alt"` - Image alt text
  - `"title"` - Element title attribute
  - `"data-value"` - Custom data attribute

## Creating Your Own Config

### Step 1: Copy Example

```bash
cp configs/example-config.json configs/my-config.local.json
```

### Step 2: Edit

```json
{
  "backendUrl": "https://your-backend.com/api/data",
  "urlConfigs": [
    {
      "urlPattern": "https://your-site.com/*",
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

### Step 3: Import

- Via UI: Click "Import Config" in extension popup
- Via Test: Use `loadConfigFromFile()` helper

## Validation

Configs are validated against `config-schema.json` when imported.

Common errors:

❌ **Invalid URL format**
```json
"backendUrl": "not-a-url"  // Must start with http:// or https://
```

✅ **Valid URL**
```json
"backendUrl": "http://localhost:3000/relay"
```

❌ **Invalid field name**
```json
"name": "product title"  // No spaces allowed
```

✅ **Valid field name**
```json
"name": "product_title"
```

❌ **Empty selector**
```json
"selector": ""  // Must not be empty
```

✅ **Valid selector**
```json
"selector": "#product-title"
```

## Tips

### Multiple Environments

Create different configs for different environments:

```
configs/
  ├── dev.local.json       (localhost:3000)
  ├── staging.local.json   (staging.example.com)
  └── prod.local.json      (api.example.com)
```

### Team Sharing

Commit example configs to version control:

```
configs/
  ├── example-config.json     ✅ Committed
  ├── test-config.json        ✅ Committed
  └── my-config.local.json    ❌ Not committed (.gitignore)
```

### Testing Specific Pages

Create configs for specific test scenarios:

```
configs/
  ├── test-products.local.json
  ├── test-articles.local.json
  └── test-forms.local.json
```

## Schema Validation

The extension validates configs using `config-schema.json`. You can also validate manually:

### Using Online Tool

1. Go to https://www.jsonschemavalidator.net/
2. Paste `config-schema.json` in left panel
3. Paste your config in right panel
4. Check for errors

### Using VS Code

Add to your config file:

```json
{
  "$schema": "./config-schema.json",
  "backendUrl": "...",
  ...
}
```

VS Code will provide autocomplete and validation!

## Troubleshooting

### Config Not Loading

1. Check JSON syntax (use JSONLint.com)
2. Verify required fields are present
3. Check browser console for errors
4. Validate against schema

### Fields Not Extracting

1. Verify selectors exist on target page
2. Test selector in browser DevTools: `document.querySelector('selector')`
3. Check attribute is correct for element type
4. Ensure URL pattern matches target page

### Backend Not Receiving Data

1. Verify `backendUrl` is correct
2. Check backend server is running
3. Look for CORS errors in console
4. Test backend endpoint with curl/Postman

## Examples

See `example-config.json` and `test-config.json` for complete examples.

## Learn More

- [Full Documentation](../README.md)
- [Testing Guide](../TESTING.md)
- [JSON Schema Specification](http://json-schema.org/)
