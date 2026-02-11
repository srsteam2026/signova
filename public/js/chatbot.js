const chatbot = {
    isOpen: false,
    guidelines: {
        // General Help
        "help": "*Sure! I’m here to help you. Please choose what you need assistance with.*",
        "how does this app work": "*This application allows you to upload documents, send them for electronic signature, track status, and manage signed files securely.*",
        "what can you do": "*I can help you upload documents, sign files, check status, send reminders, and answer legal or technical questions.*",
        "guide me": "*No problem! I’ll guide you step by step. What would you like to do first?*",
        "new user help": "*Welcome! Start by uploading a document, add signers, and send it for signing. I’ll assist you at every step.*",

        // Account & Login
        "forgot password": "*Click on “Forgot Password”, enter your registered email, and follow the reset link sent to your inbox.*",
        "reset my password": "*A password reset link has been sent to your registered email.*",
        "i can’t log in": "*Please check your email and password. If the issue continues, try resetting your password.*",
        "change my email": "*You can update your email from Profile Settings → Account Information.*",
        "update profile": "*Your profile can be updated from the Profile section.*",

        // Document Upload
        "how to upload document": "*Click on “Upload Document”, select your file, and confirm upload.*",
        "upload file": "*Please select a document to upload.*",
        "allowed file formats": "*PDF, DOCX, and PNG formats are supported.*",
        "file size limit": "*Maximum allowed file size is 10 MB.*",
        "upload failed": "*Please check your file format, size, and internet connection, then try again.*",

        // Signing Help
        "how to sign a document": "*Open the document, click on the “Sign” button, place your signature, and submit.*",
        "where to click sign": "*Click on the highlighted signature field to sign.*",
        "can i sign on mobile": "*Yes, you can sign documents using your mobile device.*",
        "is drawing signature allowed": "*Yes, you can draw your signature using mouse or touchscreen.*",
        "how to use digital signature": "*Connect your DSC token, select the certificate, and proceed with signing.*",

        // Document Status Checker
        "my document status": "*Your document is currently **Pending** for signatures.*",
        "check document status": "*Fetching the latest document status for you.*",
        "is my document signed": "*This document is partially signed. Waiting for remaining signers.*",
        "pending documents": "*You have 2 documents pending for signature.*",
        "show rejected documents": "*Displaying all rejected documents.*",
        "who has signed": "*John and Priya have completed their signatures.*",
        "who is pending": "*Waiting for signature from Alex.*",
        "why was it rejected": "*The document was rejected due to incorrect signature placement.*",
        "estimated completion time": "*Estimated completion time is within 24 hours.*",
        "document expiry date": "*This document will expire on 20-02-2026.*",
        "search document by name": "*Please enter the document name.*",
        "find document id 245": "*Document ID 245 found. Status: Signed.*",
        "last uploaded document": "*Your last uploaded document is “Agreement.pdf”.*",

        // Smart Reminder Bot
        "send reminder": "*Reminder has been sent to pending signers.*",
        "send reminder to john": "*Reminder successfully sent to John.*",
        "remind all pending signers": "*All pending signers have been notified.*",
        "notify next signer": "*The next signer has been notified.*",
        "enable auto reminder": "*Auto reminders are now enabled.*",
        "send reminder every 24 hours": "*Reminder frequency set to every 24 hours.*",
        "stop reminders": "*Auto reminders have been disabled.*",
        "change reminder frequency": "*Please choose a new reminder interval.*",
        "reminder sent": "*Yes, the reminder was sent successfully.*",
        "show reminder history": "*Displaying reminder history.*",

        // Signature Guidance Assistant
        "where should i sign": "*Please sign in the highlighted signature area.*",
        "show signature area": "*Highlighting the signature area now.*",
        "move signature box": "*You can drag the signature box to reposition it.*",
        "add initial here": "*Initial field added successfully.*",
        "how to use dsc": "*Insert your USB token, select the certificate, and proceed.*",
        "my certificate not detected": "*Please reconnect your DSC token and try again.*",
        "dsc error": "*An error occurred while accessing the certificate. Please retry.*",
        "usb token not working": "*Check drivers and reconnect the USB token.*",
        "signature failed": "*Signature failed. Please retry or check your certificate.*",
        "invalid signature error": "*The signature is invalid. Please sign again.*",
        "document locked": "*This document is locked and cannot be modified.*",
        "signing timeout issue": "*Session timed out. Please restart the signing process.*",

        // Legal Information Assistant
        "is e-sign legally valid": "*Yes, electronic signatures are legally valid.*",
        "is this valid in india": "*Yes, it complies with the IT Act, 2000.*",
        "it act compliance": "*This system follows IT Act and e-Sign guidelines.*",
        "is aadhaar esign legal": "*Yes, Aadhaar eSign is legally recognized in India.*",
        "how secure is this system": "*All documents are encrypted and securely stored.*",
        "is my document encrypted": "*Yes, documents are protected using encryption.*",
        "can someone edit after signing": "*No, signed documents cannot be modified.*",
        "how tamper-proof is this": "*Any modification will invalidate the signature.*",
        "what is audit trail": "*An audit trail records every action on the document.*",
        "can i download audit report": "*Yes, audit reports can be downloaded.*",
        "what details are tracked": "*Signer details, timestamps, IP address, and actions.*",

        // AI Contract Summary
        "summarize this document": "*Here is a brief summary of the document.*",
        "key points only": "*Displaying important clauses and highlights.*",
        "any risk clauses": "*Potential risk clauses have been identified.*",

        // Voice Support
        "sign my document": "*Opening your document for signing.*",
        "didn’t understand": "*Sorry, please repeat the command.*",
        "cancel command": "*Command cancelled.*",

        // Admin Control
        "show dashboard": "*Opening admin dashboard.*",
        "active users count": "*Currently, 128 users are active.*",
        "generate audit report": "*Audit report generated successfully.*",
        "system status": "*All systems are running normally.*",

        // UX Boosters
        "ux_boosters_1": "*Sure! I’ll help you 😊*",
        "ux_boosters_2": "*No worries, let’s fix this 👍*",
        "ux_boosters_3": "*Action completed successfully ✅*",
        "ux_boosters_4": "*Document signed 🎉*"
    },

    init: () => {
        const trigger = document.getElementById('chatbot-trigger');
        const closeBtn = document.getElementById('close-chat');
        const sendBtn = document.getElementById('btn-send-chat');
        const input = document.getElementById('chat-input');
        // Quick replies removed: users must type manually

        trigger.onclick = () => chatbot.toggle();
        closeBtn.onclick = () => chatbot.toggle();

        sendBtn.onclick = () => chatbot.handleSend();
        input.onkeypress = (e) => {
            if (e.key === 'Enter') chatbot.handleSend();
        };
    },

    toggle: () => {
        const window = document.getElementById('chatbot-window');
        chatbot.isOpen = !chatbot.isOpen;
        if (chatbot.isOpen) {
            window.classList.add('active');
        } else {
            window.classList.remove('active');
        }
    },

    handleSend: () => {
        const input = document.getElementById('chat-input');
        const text = input.value.trim();
        if (text) {
            chatbot.addUserMessage(text);
            chatbot.processQuery(text);
            input.value = '';
        }
    },

    addUserMessage: (text) => {
        const container = document.getElementById('chat-messages');
        const div = document.createElement('div');
        div.className = 'chat-bubble bubble-user';
        div.textContent = text;
        container.appendChild(div);
        container.scrollTop = container.scrollHeight;
    },

    addBotMessage: (text) => {
        const container = document.getElementById('chat-messages');
        const div = document.createElement('div');
        div.className = 'chat-bubble bubble-bot';
        div.innerHTML = text.replace(/\n/g, '<br>');
        container.appendChild(div);
        container.scrollTop = container.scrollHeight;
    },

    processQuery: (text) => {
        const q = text.trim().toLowerCase();
        let response = null;
        // Try to find an exact match first
        if (chatbot.guidelines[q]) {
            response = chatbot.guidelines[q];
        } else {
            // Try to find a partial match
            for (const key in chatbot.guidelines) {
                if (q.includes(key)) {
                    response = chatbot.guidelines[key];
                    break;
                }
            }
        }
        if (!response) {
            // Fallback for greetings
            if (q.includes('hello') || q.includes('hi')) {
                response = "Hello! How can I assist you with the Electronic Signature System today?";
            } else {
                response = "I'm sorry, I don't have information on that. Please try asking about uploading, signing, reminders, status, or legal info.";
            }
        }
        setTimeout(() => {
            chatbot.addBotMessage(response);
        }, 500);
    }
};

window.addEventListener('DOMContentLoaded', chatbot.init);
