// background.js — service worker
// Runs independently of popup being open or closed

// Listen for extension install
chrome.runtime.onInstalled.addListener(() => {
    console.log("AI Assistant extension installed");
});

// Listen for messages from popup or content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log("Background received:", message);
    return true; // keeps message channel open for async responses
});