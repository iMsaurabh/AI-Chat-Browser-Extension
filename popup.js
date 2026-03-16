// API configuration
const API_URL = "http://localhost:3000";
// Generate unique session per browser install
// chrome.storage persists this across popup open/close
// popup.js — replace SESSION_ID line with this
// chrome.storage.local persists data across popup sessions
async function getSessionId() {
    return new Promise((resolve) => {
        chrome.storage.local.get("sessionId", (result) => {
            if (result.sessionId) {
                resolve(result.sessionId);
            } else {
                // First time — generate and save
                const newId = "extension-" + Math.random().toString(36).substr(2, 9);
                chrome.storage.local.set({ sessionId: newId });
                resolve(newId);
            }
        });
    });
}

// popup.js — add to DOMContentLoaded
async function checkConnection() {
    try {
        const response = await fetch(`${API_URL}/health`);
        if (response.ok) {
            setStatus("🟢 Connected");
        } else {
            setStatus("🔴 API Error");
        }
    } catch {
        setStatus("🔴 Server not running");
    }
}

let selectedPageText = "";

// When popup opens — check if user has selected text on the page
document.addEventListener("DOMContentLoaded", async () => {

    // Call on popup open
    checkConnection();
    // Query the active tab
    const [tab] = await chrome.tabs.query({
        active: true,       // currently active tab
        currentWindow: true // in current window
    });

    try {
        // Execute script in the context of the webpage
        // This runs content.js function to get selected text
        const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => window.getSelection().toString()
            // window.getSelection() = browser API for selected text
        });

        const selected = results[0]?.result?.trim();

        if (selected) {
            selectedPageText = selected;
            // Show the selected text bar
            document.getElementById("selectedTextBar").style.display = "block";
            // Show first 50 chars with ellipsis
            document.getElementById("selectedTextPreview").textContent =
                selected.length > 50 ? selected.substring(0, 50) + "..." : selected;
        }
    } catch (error) {
        // Some pages block script injection (e.g. chrome:// pages)
        console.log("Could not get selected text:", error.message);
    }
});

// Send button click handler
document.getElementById("sendButton").addEventListener("click", sendMessage);

// Also send on Enter key (but Shift+Enter = new line)
document.getElementById("messageInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();  // prevent default newline
        sendMessage();
    }
});

async function sendMessage() {
    const sessionId = await getSessionId(); // ← must await
    const input = document.getElementById("messageInput");
    const message = input.value.trim();

    if (!message) return;

    const fullMessage = selectedPageText
        ? `Context from page: "${selectedPageText}"\n\nQuestion: ${message}`
        : message;

    addMessage(message, "user");
    input.value = "";

    const button = document.getElementById("sendButton");
    button.disabled = true;
    setStatus("Thinking...");

    try {
        const response = await fetch(`${API_URL}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                sessionId: sessionId, // ← use awaited value
                message: fullMessage
            })
        });

        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        addMessage(data.reply, "assistant");
        setStatus("");

        // Clear selected text after first use
        selectedPageText = "";
        document.getElementById("selectedTextBar").style.display = "none";

    } catch (error) {
        addMessage("Error connecting to API. Is your server running?", "assistant");
        setStatus("");
    } finally {
        // Re-enable button regardless of success or failure
        button.disabled = false;
    }
}

function addMessage(text, role) {
    const container = document.getElementById("chatContainer");
    const div = document.createElement("div");
    div.className = `message ${role}-message`;
    div.textContent = text;
    container.appendChild(div);
    // Auto scroll to latest message
    container.scrollTop = container.scrollHeight;
}

document.getElementById("clearButton").addEventListener("click", async () => {
    const sessionId = await getSessionId();

    await fetch(`${API_URL}/chat/${sessionId}`, {
        method: "DELETE"
    });

    // Clear UI
    const container = document.getElementById("chatContainer");
    container.innerHTML = `
        <div class="message assistant-message">
            Chat cleared. How can I help you?
        </div>
    `;
});

function setStatus(text) {
    document.getElementById("status").textContent = text;
}