const nodemailer = require('nodemailer');

const sendEmail = async (options) => {
    // Create a transporter using Gmail
    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.SMTP_EMAIL || process.env.EMAIL_USERNAME,
            pass: process.env.SMTP_PASSWORD || process.env.EMAIL_PASSWORD,
        },
    });

    // Define the email options
    const message = {
        from: `${process.env.FROM_NAME || 'Cortex Clash Admin'} <${process.env.FROM_EMAIL || process.env.SMTP_EMAIL || process.env.EMAIL_USERNAME}>`,
        to: options.email,
        subject: options.subject,
        text: options.message,
    };

    // Send the email
    const info = await transporter.sendMail(message);

    console.log('Message sent: %s', info.messageId);
};

module.exports = sendEmail;
