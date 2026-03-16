---

# Day 27 — Browser Extension
## Append to Day 26 README

---

## What We Built

A Chrome/Edge extension that:
- Adds AI chat to any webpage
- Reads selected text from page as context
- Maintains persistent conversation history
- Shows connection status to your API
- Works with your existing Express backend unchanged

---

## Project Structure

```
day27-extension/
  manifest.json     ← brain — tells browser what extension does
  popup.html        ← UI shown when icon clicked
  popup.js          ← logic, API calls, session management
  content.js        ← runs on every webpage
  background.js     ← service worker, runs in background
  icon.png          ← toolbar icon
```

---

## Core Concepts

### 1. Manifest V3 — The Control File

`manifest.json` is the most important file. Every extension starts here:

```json
{
    "manifest_version": 3,        // always 3 — current Chrome standard
    "name": "AI Assistant",
    "version": "1.0",

    "action": {
        "default_popup": "popup.html",   // shown when icon clicked
        "default_icon": "icon.png"
    },

    "permissions": [
        "activeTab",    // access current tab info
        "scripting",    // run scripts on webpages
        "storage"       // persist data locally
    ],

    "host_permissions": [
        "http://localhost:3000/*"   // which URLs extension can call
    ],

    "content_scripts": [{
        "matches": ["<all_urls>"],  // run on ALL websites
        "js": ["content.js"]
    }],

    "background": {
        "service_worker": "background.js"
    }
}
```

**Permissions explained:**

| Permission | What it allows |
|-----------|---------------|
| `activeTab` | Access current tab URL and title |
| `scripting` | Execute scripts on webpages |
| `storage` | Use `chrome.storage` to persist data |
| `tabs` | Access all open tabs info |
| `bookmarks` | Read/write bookmarks |
| `history` | Access browsing history |
| `downloads` | Manage downloads |

---

### 2. The Five Files and Their Roles

```
┌─────────────────────────────────────────────────────────────┐
│                    BROWSER EXTENSION                        │
│                                                             │
│  manifest.json          ← configuration only, no logic     │
│                                                             │
│  ┌──────────────┐       ← shown when user clicks icon      │
│  │  popup.html  │         fixed size UI                     │
│  │  popup.js    │         has full access to Chrome APIs    │
│  └──────────────┘         can call your backend API         │
│                                                             │
│  content.js              ← injected into every webpage      │
│                            can read/modify page DOM         │
│                            talks to popup via messages      │
│                                                             │
│  background.js           ← always running service worker    │
│                            handles events and alarms        │
│                            coordinates between files        │
└─────────────────────────────────────────────────────────────┘
```

### 3. How Files Communicate

Files cannot directly call each other's functions. They use **message passing**:

```javascript
// popup.js → content.js
chrome.tabs.sendMessage(tabId, { type: "GET_DATA" });

// content.js → popup.js
chrome.runtime.sendMessage({ type: "DATA", payload: data });

// Any file → background.js
chrome.runtime.sendMessage({ type: "BACKGROUND_TASK" });

// background.js → any tab
chrome.tabs.sendMessage(tabId, { type: "DO_SOMETHING" });
```

### 4. Chrome Storage vs localStorage

Extensions cannot use `localStorage` reliably across contexts. Always use `chrome.storage`:

```javascript
// Save
chrome.storage.local.set({ key: value });

// Read
chrome.storage.local.get("key", (result) => {
    console.log(result.key);
});

// Read as Promise (cleaner)
async function getData() {
    return new Promise((resolve) => {
        chrome.storage.local.get("sessionId", (result) => {
            resolve(result.sessionId);
        });
    });
}
```

| | `localStorage` | `chrome.storage.local` |
|---|---|---|
| Works in popup | ✅ | ✅ |
| Works in content.js | ✅ | ✅ |
| Works in background.js | ❌ | ✅ |
| Shared across contexts | ❌ | ✅ |
| Persists after update | ❌ | ✅ |

### 5. Content Scripts vs Popup Scripts

```
content.js                         popup.js
──────────                         ────────
Runs on the webpage                Runs in popup window
Has access to page DOM             Has access to Chrome APIs
Can read/modify page content       Can call your backend
Cannot access Chrome storage       Can access Chrome storage
  directly — use messaging           directly
Runs even when popup is closed     Only runs when popup is open
```

### 6. Selected Text Pattern

Reading what user selected on a page:

```javascript
// In popup.js — execute script on the webpage
const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => window.getSelection().toString()
    // window.getSelection() = browser native API
    // .toString() converts Selection object to plain string
});

const selectedText = results[0]?.result?.trim();
```

---

## How to Load and Reload Extension

```
Load for first time:
1. edge://extensions or chrome://extensions
2. Enable Developer Mode
3. Click "Load unpacked"
4. Select extension folder

After making changes:
1. Go to edge://extensions
2. Find your extension
3. Click refresh icon ↻
   (popup changes reload automatically,
    manifest/background changes need full reload)
```

---

## How to Debug

```
Popup errors:
  Right click extension icon → Inspect
  Opens DevTools for popup context

Content script errors:
  F12 on any webpage → Console
  Content script logs appear here

Background script errors:
  edge://extensions → Your extension → "Service Worker" link
  Opens DevTools for background context
```

---

## Building an Extension for Different Functionality

### Step 1 — Define What Your Extension Does

Answer these questions before writing any code:

```
1. When does it activate?
   - User clicks icon → popup
   - User right clicks → context menu
   - Page loads → content script auto-runs
   - Keyboard shortcut → command

2. What does it need access to?
   - Current page content → content.js + scripting permission
   - All tabs → tabs permission
   - User data persistence → storage permission
   - External API → host_permissions

3. Where does the UI live?
   - Small overlay → popup.html
   - Full page → options page or new tab
   - Injected into webpage → content.js creates DOM elements
   - No UI, runs silently → background.js only
```

### Step 2 — Choose Your Architecture

**Pattern 1 — Popup Only** (what we built)
```
User clicks icon → popup.html shows → popup.js handles everything
Good for: chat interfaces, quick tools, settings
```

**Pattern 2 — Content Script Heavy**
```
Content script injects UI into every page
Good for: highlighting tools, page modifiers, reading assistants
```

**Pattern 3 — Background Worker**
```
Runs silently, monitors events, no visible UI
Good for: ad blockers, tab managers, productivity trackers
```

**Pattern 4 — Full Page**
```
Opens a new tab with full application
Good for: complex tools, dashboards, note taking apps
```

### Step 3 — Common Extension Patterns with Code

**Read current page URL:**
```javascript
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
console.log(tab.url);
console.log(tab.title);
```

**Inject UI element into webpage:**
```javascript
// content.js
const button = document.createElement("button");
button.textContent = "AI";
button.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 9999;
    padding: 10px;
    background: #2563eb;
    color: white;
    border: none;
    border-radius: 50%;
    cursor: pointer;
`;
document.body.appendChild(button);
```

**Add right-click context menu:**
```javascript
// background.js
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: "analyzeText",
        title: "Analyze with AI",
        contexts: ["selection"]  // show when text is selected
    });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === "analyzeText") {
        console.log("Selected:", info.selectionText);
        // open popup or send to API
    }
});
// Add "contextMenus" to permissions in manifest.json
```

**Keyboard shortcut:**
```json
// manifest.json
"commands": {
    "toggle-extension": {
        "suggested_key": {
            "default": "Ctrl+Shift+A"
        },
        "description": "Toggle AI Assistant"
    }
}
```
```javascript
// background.js
chrome.commands.onCommand.addListener((command) => {
    if (command === "toggle-extension") {
        // open popup or toggle content script UI
    }
});
```

**Save and retrieve data:**
```javascript
// Save user preferences
chrome.storage.local.set({ 
    theme: "dark",
    apiUrl: "http://localhost:3000"
});

// Read on startup
chrome.storage.local.get(["theme", "apiUrl"], (result) => {
    applyTheme(result.theme);
    connectToApi(result.apiUrl);
});
```

**Call your backend API:**
```javascript
// Always use try/catch — API might be down
async function callApi(endpoint, data) {
    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error("API call failed:", error.message);
        return null;
    }
}
```

### Step 4 — Example: Building a Different Extension

Say you want to build a **price tracker** instead of AI chat. Same structure, different logic:

```
manifest.json    ← same structure, different permissions
popup.html       ← shows tracked items list instead of chat
popup.js         ← reads prices, saves to storage, shows alerts
content.js       ← reads price from current product page DOM
background.js    ← checks prices periodically using alarms
```

```javascript
// content.js — read price from page
const priceElement = document.querySelector(".price");
const price = priceElement?.textContent?.trim();
chrome.runtime.sendMessage({ type: "PRICE_FOUND", price });

// background.js — check prices every hour
chrome.alarms.create("checkPrices", { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "checkPrices") {
        // check all saved prices
    }
});
```

The extension structure never changes — only what each file does inside.

---

## New Syntaxes Reference

| Syntax | What it does |
|--------|-------------|
| `chrome.tabs.query({ active: true })` | Get current active tab |
| `chrome.scripting.executeScript({ target, func })` | Run function on webpage |
| `window.getSelection().toString()` | Get selected text on page |
| `chrome.storage.local.set({ key: val })` | Persist data in extension |
| `chrome.storage.local.get("key", cb)` | Read persisted data |
| `chrome.runtime.sendMessage({})` | Send message between extension files |
| `chrome.runtime.onMessage.addListener()` | Listen for messages |
| `chrome.tabs.sendMessage(tabId, {})` | Send message to specific tab |
| `chrome.contextMenus.create({})` | Add right-click menu item |
| `chrome.commands.onCommand.addListener()` | Listen for keyboard shortcuts |
| `chrome.alarms.create("name", {})` | Schedule recurring task |
| `results[0]?.result` | Optional chaining — safe access |
| `container.scrollTop = container.scrollHeight` | Auto scroll to bottom |

---

## Three Deployment Models — Complete

```
Day 25 — Cloud SaaS
  ✅ Deployed on Render
  ✅ Public URL anyone can access
  ✅ Auto-deploys from GitHub
  ✅ Health check endpoint

Day 26 — Self-Hosted
  ✅ Docker Compose (api + redis)
  ✅ Redis session persistence
  ✅ Configuration via .env
  ✅ Admin endpoints
  ✅ SELF-HOSTING.md guide

Day 27 — Browser Extension
  ✅ Works on any webpage
  ✅ Selected text as context
  ✅ Persistent sessions
  ✅ Connection status
  ✅ Clear chat button
  ✅ Works in Chrome and Edge
```

---

## ⚠️ Known Limitations

### Extension Only Works with Local Server
`host_permissions` points to `localhost:3000`. For production change to your Render URL:
```json
"host_permissions": [
    "https://your-app.onrender.com/*"
]
```

### Not Published to Extension Store
Loading unpacked only works in Developer Mode. Publishing to Chrome Web Store or Edge Add-ons store requires:
- Developer account ($5 one-time fee for Chrome)
- Privacy policy
- Extension review (1-3 days)

### CORS Required for Extensions
Browsers block extension API calls without CORS headers on your server. Always add `cors()` middleware when your API needs to be called from extensions or frontends.

### Manifest V3 Service Worker Limitations
Background service workers sleep after inactivity — they cannot maintain persistent connections. Use `chrome.alarms` for recurring tasks instead of `setInterval`.