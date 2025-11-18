# PageRelay Configuration Format

Complete guide to the PageRelay JSON configuration format.

## Table of Contents

- [Quick Start](#quick-start)
- [Configuration Structure](#configuration-structure)
- [Field Reference](#field-reference)
- [Examples](#examples)
- [Validation](#validation)
- [Best Practices](#best-practices)

---

## Quick Start

### Create a Configuration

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

### Use in Extension

1. Open PageRelay extension popup
2. Click "📥 Import Config"
3. Select your `.json` file
4. Done! Extension is configured

### Use in Tests

```javascript
const { loadConfigFromFile } = require('./helpers/extension-helpers');

await loadConfigFromFile(page, extensionId, 'configs/my-config.json');
```

---

## Configuration Structure

```
{
  backendUrl: string (required)
  urlConfigs: array (required)
    └── [
          {
            urlPattern: string (required)
            fields: array (required)
              └── [
                    {
                      name: string (required)
                      selector: string (required)
                      attribute: string (required)
                    }
                  ]
          }
        ]
}
```

---

## Field Reference

### Root Level

#### `backendUrl` (required)

**Type:** `string`
**Format:** URL starting with `http://` or `https://`
**Description:** The backend server endpoint where extracted data will be sent

**Examples:**
```json
"backendUrl": "http://localhost:3000/relay"
"backendUrl": "https://api.example.com/data/collect"
"backendUrl": "https://my-backend.herokuapp.com/webhook"
```

**Validation:**
- ✅ Must start with `http://` or `https://`
- ✅ Must be a valid URL
- ❌ Cannot be empty
- ❌ Cannot be relative path

---

#### `urlConfigs` (required)

**Type:** `array`
**Minimum items:** 1
**Description:** Array of URL pattern configurations

**Example:**
```json
"urlConfigs": [
  { "urlPattern": "...", "fields": [...] },
  { "urlPattern": "...", "fields": [...] }
]
```

---

### URL Configuration Object

#### `urlPattern` (required)

**Type:** `string`
**Description:** URL pattern to match (supports `*` wildcard)
**Pattern matching:** Case-insensitive

**Wildcard Rules:**
- `*` matches any characters (including `/`)
- `?` matches single character
- Literal characters must match exactly

**Examples:**

| Pattern | Matches | Doesn't Match |
|---------|---------|---------------|
| `https://example.com/*` | `https://example.com/page` | `http://example.com/` |
| `https://*.example.com/*` | `https://shop.example.com/products` | `https://example.com/` |
| `http://localhost:3002/*` | `http://localhost:3002/test.html` | `http://localhost:3003/` |
| `file://*/test-page.html` | `file:///path/to/test-page.html` | `file:///other.html` |
| `https://example.com/products/?id=*` | `https://example.com/products/1id=123` | `https://example.com/products/` |

**Best Practices:**
```json
// Good - specific
"urlPattern": "https://example.com/products/*"

// Good - subdomain wildcard
"urlPattern": "https://*.example.com/api/*"

// Too broad - will match everything
"urlPattern": "*"

// Better - at least specify domain
"urlPattern": "https://example.com/*"
```

---

#### `fields` (required)

**Type:** `array`
**Minimum items:** 1
**Description:** Fields to extract from matching pages

**Example:**
```json
"fields": [
  {
    "name": "product_title",
    "selector": "#product-title",
    "attribute": "textContent"
  },
  {
    "name": "product_price",
    "selector": ".price",
    "attribute": "textContent"
  }
]
```

---

### Field Object

#### `name` (required)

**Type:** `string`
**Pattern:** `^[a-zA-Z0-9_-]+$`
**Description:** Field name (used as key in extracted data)

**Rules:**
- Must contain only: letters, numbers, underscores, hyphens
- No spaces allowed
- Case-sensitive
- Should be descriptive

**Examples:**

✅ **Valid:**
```json
"name": "product_title"
"name": "author_name"
"name": "price_USD"
"name": "article-date"
"name": "image1"
```

❌ **Invalid:**
```json
"name": "product title"  // No spaces
"name": "price$"         // No special chars
"name": ""               // Cannot be empty
"name": "123"            // Should be descriptive
```

---

#### `selector` (required)

**Type:** `string`
**Description:** CSS selector to find the element

**Supports:**
- Element selectors: `div`, `span`, `h1`
- ID selectors: `#product-id`
- Class selectors: `.product-class`
- Attribute selectors: `[data-id="123"]`
- Pseudo-classes: `:first-child`, `:nth-child(2)`
- Combinators: `div > span`, `h1 + p`

**Examples:**

```json
// ID selector (most specific)
"selector": "#product-title"

// Class selector
"selector": ".product-price"

// Element with class
"selector": "h1.main-title"

// Nested selector
"selector": ".product-card .title"

// Direct child
"selector": "div.container > h1"

// Attribute selector
"selector": "[data-testid='product-name']"

// Nth child
"selector": ".product-list li:nth-child(1)"

// Complex selector
"selector": "div.product > h2.title.primary"
```

**Best Practices:**

```json
// ✅ Good - specific and stable
"selector": "#product-title"
"selector": "[data-testid='title']"

// ⚠️ Fragile - depends on structure
"selector": "div > div > div > h1"

// ⚠️ Too generic - might match multiple
"selector": "h1"

// ✅ Better - more specific
"selector": "h1.product-title"
```

---

#### `attribute` (required)

**Type:** `string`
**Enum:** One of the following values

**Valid Attributes:**

| Attribute | Description | Use Case |
|-----------|-------------|----------|
| `textContent` | All text inside element (default) | Titles, descriptions, text |
| `innerText` | Visible text only | Rendered text content |
| `href` | Link URL | Links, anchors |
| `src` | Source URL | Images, scripts |
| `value` | Input field value | Form inputs |
| `alt` | Image alt text | Image descriptions |
| `title` | Element title attribute | Tooltips |
| `data-value` | Custom data attribute | Custom data attributes |

**Examples:**

```json
// Extract text content
{
  "name": "title",
  "selector": "h1",
  "attribute": "textContent"
}

// Extract link URL
{
  "name": "product_link",
  "selector": "a.product-url",
  "attribute": "href"
}

// Extract image source
{
  "name": "product_image",
  "selector": "img.product-img",
  "attribute": "src"
}

// Extract input value
{
  "name": "quantity",
  "selector": "input#quantity",
  "attribute": "value"
}

// Extract custom data attribute
{
  "name": "product_id",
  "selector": "[data-product-id]",
  "attribute": "data-value"
}
```

**textContent vs innerText:**

```html
<div id="example">
  Hello
  <span style="display:none">Hidden</span>
  World
</div>
```

- `textContent`: `"Hello Hidden World"` (includes hidden text)
- `innerText`: `"Hello World"` (only visible text)

---

## Complete Examples

### E-commerce Product Page

```json
{
  "backendUrl": "https://api.mysite.com/products/collect",
  "urlConfigs": [
    {
      "urlPattern": "https://shop.example.com/products/*",
      "fields": [
        {
          "name": "product_name",
          "selector": "h1.product-title",
          "attribute": "textContent"
        },
        {
          "name": "price",
          "selector": ".price-current",
          "attribute": "textContent"
        },
        {
          "name": "description",
          "selector": ".product-description",
          "attribute": "textContent"
        },
        {
          "name": "image_url",
          "selector": "img.product-main-image",
          "attribute": "src"
        },
        {
          "name": "product_url",
          "selector": "link[rel='canonical']",
          "attribute": "href"
        },
        {
          "name": "stock_status",
          "selector": ".stock-status",
          "attribute": "textContent"
        },
        {
          "name": "rating",
          "selector": ".rating-value",
          "attribute": "textContent"
        }
      ]
    }
  ]
}
```

### News Article

```json
{
  "backendUrl": "http://localhost:3000/relay",
  "urlConfigs": [
    {
      "urlPattern": "https://news.example.com/articles/*",
      "fields": [
        {
          "name": "headline",
          "selector": "h1.article-headline",
          "attribute": "textContent"
        },
        {
          "name": "author",
          "selector": ".author-name",
          "attribute": "textContent"
        },
        {
          "name": "publish_date",
          "selector": "time.publish-date",
          "attribute": "textContent"
        },
        {
          "name": "article_body",
          "selector": ".article-content",
          "attribute": "textContent"
        },
        {
          "name": "featured_image",
          "selector": "img.hero-image",
          "attribute": "src"
        }
      ]
    }
  ]
}
```

### Multiple Sites

```json
{
  "backendUrl": "https://api.mysite.com/data",
  "urlConfigs": [
    {
      "urlPattern": "https://site1.com/products/*",
      "fields": [
        {
          "name": "title",
          "selector": ".product-name",
          "attribute": "textContent"
        }
      ]
    },
    {
      "urlPattern": "https://site2.com/items/*",
      "fields": [
        {
          "name": "title",
          "selector": "h1.item-title",
          "attribute": "textContent"
        }
      ]
    },
    {
      "urlPattern": "https://*.example.com/*",
      "fields": [
        {
          "name": "page_title",
          "selector": "title",
          "attribute": "textContent"
        }
      ]
    }
  ]
}
```

---

## Validation

### Schema Validation

Configs are validated against `configs/config-schema.json` using JSON Schema Draft 7.

### Common Validation Errors

#### ❌ Missing backendUrl
```json
{
  "urlConfigs": [...]  // ERROR: backendUrl is required
}
```

✅ **Fix:**
```json
{
  "backendUrl": "http://localhost:3000/relay",
  "urlConfigs": [...]
}
```

#### ❌ Invalid URL format
```json
{
  "backendUrl": "not-a-url"  // ERROR: Must start with http:// or https://
}
```

✅ **Fix:**
```json
{
  "backendUrl": "http://localhost:3000/relay"
}
```

#### ❌ Invalid field name
```json
{
  "name": "product title"  // ERROR: Cannot contain spaces
}
```

✅ **Fix:**
```json
{
  "name": "product_title"
}
```

#### ❌ Invalid attribute
```json
{
  "attribute": "innerHTML"  // ERROR: Not a valid attribute
}
```

✅ **Fix:**
```json
{
  "attribute": "textContent"
}
```

---

## Best Practices

### 1. Use Descriptive Field Names

❌ **Bad:**
```json
"name": "f1"
"name": "data"
"name": "x"
```

✅ **Good:**
```json
"name": "product_title"
"name": "author_name"
"name": "publish_date"
```

### 2. Use Specific Selectors

❌ **Bad:**
```json
"selector": "div > div > div > span"  // Fragile
"selector": "h1"                      // Too generic
```

✅ **Good:**
```json
"selector": "#product-title"
"selector": "[data-testid='title']"
"selector": ".product-card h1.title"
```

### 3. Choose Right Attribute

```json
// For text content
"attribute": "textContent"  // or "innerText"

// For links
"attribute": "href"

// For images
"attribute": "src"

// For form inputs
"attribute": "value"
```

### 4. Organize by Environment

```
configs/
  ├── dev.local.json        # Local development
  ├── staging.local.json    # Staging environment
  ├── prod.local.json       # Production
  └── test-config.json      # Testing (committed)
```

### 5. Version Control

**Commit:**
- ✅ `example-config.json` - Examples
- ✅ `test-config.json` - Test configurations
- ✅ `config-schema.json` - Schema

**Don't Commit:**
- ❌ `*.local.json` - Personal configs
- ❌ Configs with sensitive URLs
- ❌ Production credentials

### 6. Test Your Config

```bash
# Import in extension and test manually
# Or use in automated tests

npm test tests/config-example.spec.js
```

---

## Troubleshooting

### Config Not Loading

**Problem:** Import button doesn't work
**Solution:**
1. Check JSON syntax (use JSONLint.com)
2. Verify file has `.json` extension
3. Check browser console for errors

### Fields Not Extracting

**Problem:** Extension doesn't extract data
**Solution:**
1. Verify URL pattern matches page URL
2. Test selector in DevTools: `document.querySelector('selector')`
3. Check attribute is correct for element type
4. Ensure element exists on page

### Validation Errors

**Problem:** "Invalid configuration" message
**Solution:**
1. Check error message for specific issue
2. Validate against schema
3. Review field names (alphanumeric + underscore/hyphen only)
4. Ensure backendUrl starts with http:// or https://

---

## Learn More

- [Configuration Examples](configs/example-config.json)
- [Test Configuration](configs/test-config.json)
- [JSON Schema](configs/config-schema.json)
- [Testing Guide](TESTING.md)
- [README](README.md)
