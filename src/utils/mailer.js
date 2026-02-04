const nodemailer = require('nodemailer');

// Setup your email credentials here
// For Gmail, use "App Passwords"
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER || 'your-email@gmail.com',
        pass: process.env.EMAIL_PASS || 'your-app-password'
    }
});

const sendEmail = async (to, subject, text, html) => {
    try {
        const info = await transporter.sendMail({
            from: '"Electronic Signature System" <no-reply@college.edu>',
            to,
            subject,
            text,
            html
        });
        console.log('Email sent: %s', info.messageId);
        return true;
    } catch (error) {
        console.error('Error sending email:', error.message);
        return false;
    }
};

module.exports = { sendEmail };
