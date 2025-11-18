# Port Configuration

## Port Allocation Summary

| Port | Service | Purpose | Script |
|------|---------|---------|--------|
| **3000** | Production Backend | Example backend server for production use | `npm start` or `npm run dev` |
| **3001** | Test Server | Mock backend for Playwright tests | `npm run test:server` (auto-starts with `npm test`) |
| **3002** | Test Page Server | Serves test HTML pages via HTTP | `npm run test:serve-page` |
| **9222** | Chrome DevTools | Remote debugging for codegen mode | Automatic when running `npm run test:codegen` |

## Port Usage by Environment

### **Production / Development**
```bash
npm start              # Port 3000 - Production backend
npm run dev            # Port 3000 - Production backend (with auto-reload)
```

Configure extension with: `http://localhost:3000/relay`

### **Testing**
```bash
npm test               # Port 3001 - Test server (auto-starts)
npm run test:server    # Port 3001 - Test server (manual)
npm run test:serve-page # Port 3002 - Test page server
```

Configure extension with: `http://localhost:3001/relay`

### **Recording Tests**
```bash
npm run test:codegen   # Port 3002 - Opens test page
                       # Port 9222 - Chrome remote debugging
```

## Why Different Ports?

### **Port 3000 vs 3001**
- **Port 3000** is for your **production/development backend**
  - This is where you'd connect your extension in real usage
  - Runs `example-backend.js`
  - Can inject HTML notifications
  - Meant for actual data collection

- **Port 3001** is for the **test backend**
  - Only used during automated testing
  - Runs `tests/test-server.js`
  - Stores data for validation
  - No HTML injection (cleaner for tests)
  - Provides test-specific endpoints like `/test/data`, `/test/clear`

### **Port 3002**
- Serves test HTML pages via HTTP (instead of `file://` URLs)
- Some browser features work better with HTTP URLs
- Optional - tests can also use `file://` URLs

### **Port 9222**
- Chrome's remote debugging protocol
- Allows inspection of extension and pages
- Used when recording tests with `npm run test:codegen`

## Configuration Files

### Where ports are defined:

1. **Production Backend** (3000)
   - `example-backend.js:168` - `const PORT = process.env.PORT || 3000;`

2. **Test Server** (3001)
   - `tests/test-server.js:10` - `constructor(port = 3001)`
   - `playwright.config.js:40` - `baseURL: 'http://localhost:3001'`
   - `playwright.config.js:66` - `port: 3001`

3. **Test Page Server** (3002)
   - `tests/fixtures/serve-test-page.js:7` - `const PORT = 3002;`
   - `scripts/codegen.js:15` - `const targetUrl = process.argv[2] || 'http://localhost:3002';`

4. **Chrome DevTools** (9222)
   - `scripts/codegen.js:56` - `'--remote-debugging-port=9222'`

## Changing Ports

### To change production backend port:
```bash
PORT=8080 npm start
```

Or edit `example-backend.js:168`:
```javascript
const PORT = process.env.PORT || 3000;  // Change 3000 to your port
```

### To change test server port:
Edit `playwright.config.js`:
```javascript
baseURL: 'http://localhost:3001',  // Change URL
// ...
webServer: {
  port: 3001,  // Change port
}
```

And `tests/test-server.js`:
```javascript
constructor(port = 3001) {  // Change default port
```

### To change test page server port:
Edit `tests/fixtures/serve-test-page.js`:
```javascript
const PORT = 3002;  // Change port
```

And update `scripts/codegen.js`:
```javascript
const targetUrl = process.argv[2] || 'http://localhost:3002';  // Update URL
```

## Port Conflicts

### Check if port is in use:

**Windows:**
```bash
netstat -ano | findstr :3000
netstat -ano | findstr :3001
netstat -ano | findstr :3002
```

**Mac/Linux:**
```bash
lsof -i :3000
lsof -i :3001
lsof -i :3002
```

### Kill process using port:

**Windows:**
```bash
# Find PID from netstat output, then:
taskkill /PID <PID> /F
```

**Mac/Linux:**
```bash
kill -9 $(lsof -t -i:3000)
```

## Quick Reference

### Running everything together:

**Terminal 1 - Production Backend:**
```bash
npm start
# http://localhost:3000
```

**Terminal 2 - Test Server (if testing manually):**
```bash
npm run test:server
# http://localhost:3001
```

**Terminal 3 - Test Page Server (if needed):**
```bash
npm run test:serve-page
# http://localhost:3002
```

**Terminal 4 - Run tests:**
```bash
npm test
# Uses port 3001 automatically
```

## Environment Variables

You can override ports using environment variables:

```bash
# Production backend
PORT=8080 npm start

# Test server (modify test-server.js to read process.env.TEST_PORT)
TEST_PORT=4001 npm run test:server
```

## Summary

✅ **Port 3000** - Production/Dev backend (`example-backend.js`)
✅ **Port 3001** - Test backend (`tests/test-server.js`)
✅ **Port 3002** - Test page server (`tests/fixtures/serve-test-page.js`)
✅ **Port 9222** - Chrome remote debugging

All ports are **localhost only** and not exposed externally.
