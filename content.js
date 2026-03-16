// content.js runs in the context of every webpage
// Currently just listens for messages from popup
// Can be expanded to inject UI elements into pages

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "GET_SELECTED_TEXT") {
        // window.getSelection() = native browser API
        // toString() converts Selection object to plain string
        sendResponse({ text: window.getSelection().toString() });
    }
});