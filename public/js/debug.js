// Emergency Debug Script - Add this BEFORE app.js loads
console.log('[DEBUG] Emergency debug script loaded');

// Make togglePasswordVisibility global
window.togglePasswordVisibility = function (inputId) {
    const input = document.getElementById(inputId);
    if (input) {
        input.type = input.type === 'password' ? 'text' : 'password';
    }
};

// Log when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('[DEBUG] DOM Content Loaded');
    console.log('[DEBUG] Login form exists:', !!document.getElementById('login-form'));
    console.log('[DEBUG] app object exists:', typeof window.app);
});

// Log all errors
window.addEventListener('error', (e) => {
    console.error('[DEBUG] Global Error:', e.message, e.filename, e.lineno);
});

console.log('[DEBUG] Debug script setup complete');
