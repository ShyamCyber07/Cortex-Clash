const nodemailer = require("nodemailer");

console.log("[SMTP] Initializing SMTP Transporter...");
console.log("[SMTP] Provider: Gmail");
console.log("[SMTP] Host: smtp.gmail.com");
console.log("[SMTP] Port: 587");
console.log("[SMTP] Secure: false (STARTTLS)");

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false, // true for port 465, false for other ports (STARTTLS)
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false // Helps avoid SSL/TLS rejection on some server hosts
  }
});

// Verify connection configuration on startup
transporter.verify((error, success) => {
  if (error) {
    console.error("[SMTP] Transporter verification failed on startup:", error.message);
    console.error("[SMTP] Full Verification Error Details:", error);
  } else {
    console.log("[SMTP] Server is ready to take our messages");
  }
});

const sendEmail = async (options) => {
  const mailOptions = {
    from: `"CortexClash" <${process.env.EMAIL_USER}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html || `<p>${options.message}</p>`,
  };

  console.log("[SMTP] Sending email via Gmail SMTP to:", options.email);

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log("[SMTP] Email sent successfully. Message ID:", info.messageId);
    return info;
  } catch (error) {
    console.error(`[SMTP] Failed to send email to ${options.email}. SMTP Error:`, error.message);
    console.error("[SMTP] Full Email Send Error Details:", error);
    throw error;
  }
};

module.exports = sendEmail;
