const nodemailer = require("nodemailer");

const sendEmail = async (options) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.SMTP_EMAIL,
      pass: process.env.SMTP_PASSWORD, // Gmail App Password
    },
  });

  const mailOptions = {
    from: `"CortexClash" <${process.env.SMTP_EMAIL}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html || `<p>${options.message}</p>`,
  };

  console.log("Sending email via Gmail SMTP to:", options.email);

  const info = await transporter.sendMail(mailOptions);

  console.log("Email sent:", info.messageId);
};

module.exports = sendEmail;
