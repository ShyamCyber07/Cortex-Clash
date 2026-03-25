const nodemailer = require('nodemailer');

const sendEmail = async (options) => {
    // Create a transporter using Gmail
    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.SMTP_EMAIL,
            pass: process.env.SMTP_PASSWORD,
        },
    });

    console.log("Sending email to:", options.email);

    // Define the email options
    const mailOptions = {
        from: `"Cortex Clash Admin" <${process.env.SMTP_EMAIL}>`,
        to: options.email,
        subject: options.subject,
        text: options.message,
    };

    // Send the email
    try {
        await transporter.sendMail(mailOptions);
        console.log("Email sent");
    } catch (error) {
        console.error("Email error:", error);
    }
};

module.exports = sendEmail;
