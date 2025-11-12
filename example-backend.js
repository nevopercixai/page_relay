#!/usr/bin/env node
/**
 * Example Backend Server for PageRelay Extension
 *
 * This is a simple Express.js server that receives data from the PageRelay extension
 * and demonstrates how to respond with HTML injection.
 *
 * Install dependencies:
 *   npm install express cors
 *
 * Run:
 *   node example-backend.js
 *
 * Then configure the extension to use: http://localhost:3000/relay
 */

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors()); // Allow cross-origin requests from extension
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Main relay endpoint
app.post('/relay', (req, res) => {
  console.log('\n=== PageRelay Data Received ===');
  console.log('URL:', req.body.url);
  console.log('Title:', req.body.title);
  console.log('Timestamp:', req.body.timestamp);
  console.log('Fields:', JSON.stringify(req.body.fields, null, 2));
  console.log('================================\n');

  // Extract data from request
  const { url, title, fields } = req.body;

  // Example: Process the data
  const fieldCount = Object.keys(fields || {}).length;
  const fieldSummary = Object.entries(fields || {})
    .map(([key, value]) => {
      const preview = String(value).substring(0, 50);
      return `${key}: ${preview}`;
    })
    .join(', ');

  // Generate response with HTML injection
  const responseHtml = `
    <div id="pagerelay-notification" style="
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 20px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border-radius: 12px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.3);
      z-index: 999999;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      max-width: 400px;
      animation: slideIn 0.3s ease-out;
    ">
      <style>
        @keyframes slideIn {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        @keyframes slideOut {
          from {
            transform: translateX(0);
            opacity: 1;
          }
          to {
            transform: translateX(400px);
            opacity: 0;
          }
        }
        .slide-out {
          animation: slideOut 0.3s ease-out forwards;
        }
      </style>
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
        <h3 style="margin: 0; font-size: 18px; font-weight: 600;">
          🚀 PageRelay Success!
        </h3>
        <button
          data-pagerelay-close
          onclick="document.getElementById('pagerelay-notification').classList.add('slide-out'); setTimeout(() => document.getElementById('pagerelay-notification').remove(), 300);"
          style="
            background: rgba(255, 255, 255, 0.2);
            color: white;
            border: none;
            border-radius: 50%;
            width: 28px;
            height: 28px;
            cursor: pointer;
            font-size: 18px;
            line-height: 1;
            transition: background 0.2s;
          "
          onmouseover="this.style.background='rgba(255, 255, 255, 0.3)'"
          onmouseout="this.style.background='rgba(255, 255, 255, 0.2)'"
        >×</button>
      </div>
      <div style="font-size: 14px; line-height: 1.6;">
        <p style="margin: 0 0 8px 0;">
          <strong>Extracted ${fieldCount} field${fieldCount !== 1 ? 's' : ''}</strong>
        </p>
        <p style="margin: 0 0 8px 0; opacity: 0.9; font-size: 13px;">
          From: ${escapeHtml(title)}
        </p>
        <div style="
          background: rgba(255, 255, 255, 0.15);
          padding: 10px;
          border-radius: 6px;
          font-size: 12px;
          max-height: 100px;
          overflow-y: auto;
          font-family: 'Courier New', monospace;
          word-break: break-word;
        ">
          ${escapeHtml(fieldSummary)}
        </div>
      </div>
      <div style="margin-top: 15px; display: flex; gap: 8px;">
        <button
          data-pagerelay-action="view-data"
          onclick="console.log('Full data:', ${JSON.stringify(fields).replace(/"/g, '&quot;')}); alert('Check browser console for full data!');"
          style="
            flex: 1;
            background: rgba(255, 255, 255, 0.2);
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 6px;
            font-weight: 500;
            cursor: pointer;
            font-size: 13px;
            transition: background 0.2s;
          "
          onmouseover="this.style.background='rgba(255, 255, 255, 0.3)'"
          onmouseout="this.style.background='rgba(255, 255, 255, 0.2)'"
        >View Full Data</button>
      </div>
    </div>
  `;

  // Send response
  res.json({
    success: true,
    message: `Successfully processed ${fieldCount} fields from ${title}`,
    injectHtml: responseHtml,
    receivedAt: new Date().toISOString(),
    processedFields: fieldCount
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>PageRelay Backend</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
          max-width: 800px;
          margin: 50px auto;
          padding: 20px;
          line-height: 1.6;
        }
        h1 { color: #4285f4; }
        code {
          background: #f4f4f4;
          padding: 2px 6px;
          border-radius: 3px;
          font-family: 'Courier New', monospace;
        }
        .endpoint {
          background: #f8f9fa;
          border-left: 4px solid #4285f4;
          padding: 15px;
          margin: 20px 0;
          border-radius: 4px;
        }
        .status {
          display: inline-block;
          background: #34a853;
          color: white;
          padding: 5px 10px;
          border-radius: 4px;
          font-size: 14px;
          font-weight: 600;
        }
      </style>
    </head>
    <body>
      <h1>🚀 PageRelay Backend Server</h1>
      <p><span class="status">RUNNING</span></p>

      <h2>Configuration</h2>
      <p>Use this URL in your PageRelay extension:</p>
      <div class="endpoint">
        <strong>POST</strong> <code>http://localhost:${PORT}/relay</code>
      </div>

      <h2>Available Endpoints</h2>

      <div class="endpoint">
        <strong>POST /relay</strong><br>
        Main endpoint for receiving page data from the extension.
      </div>

      <div class="endpoint">
        <strong>GET /health</strong><br>
        Health check endpoint. <a href="/health">Check status</a>
      </div>

      <h2>How to Use</h2>
      <ol>
        <li>Make sure this server is running</li>
        <li>Open the PageRelay extension in Chrome</li>
        <li>Set backend URL to: <code>http://localhost:${PORT}/relay</code></li>
        <li>Configure URL patterns and fields</li>
        <li>Visit a matching page and watch the console here!</li>
      </ol>

      <h2>Logs</h2>
      <p>Check your terminal/console where this server is running to see incoming data.</p>
    </body>
    </html>
  `);
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    error: err.message
  });
});

// Start server
app.listen(PORT, () => {
  console.log('╔═══════════════════════════════════════════════════════╗');
  console.log('║                                                       ║');
  console.log('║         PageRelay Example Backend Server             ║');
  console.log('║                                                       ║');
  console.log('╚═══════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`🚀 Server running on: http://localhost:${PORT}`);
  console.log(`📋 Dashboard: http://localhost:${PORT}/`);
  console.log(`💚 Health check: http://localhost:${PORT}/health`);
  console.log(`📡 Relay endpoint: http://localhost:${PORT}/relay`);
  console.log('');
  console.log('Configure your PageRelay extension to use:');
  console.log(`   http://localhost:${PORT}/relay`);
  console.log('');
  console.log('Press Ctrl+C to stop the server');
  console.log('');
});

/**
 * HTML escape utility (same as extension)
 */
function escapeHtml(text) {
  if (!text) return '';
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return String(text).replace(/[&<>"']/g, m => map[m]);
}
