const nodemailer = require("nodemailer");

console.log("[SMTP] Initializing SMTP Transporter...");
console.log("[SMTP] Provider: Brevo");
console.log(`[SMTP] Host: ${process.env.SMTP_HOST}`);
console.log(`[SMTP] Port: ${process.env.SMTP_PORT}`);
console.log(`[SMTP] Auth User: ${process.env.SMTP_USER}`);
console.log(`[SMTP] Sender Email: ${process.env.SMTP_EMAIL}`);

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false, // STARTTLS
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD
  },
  tls: {
    rejectUnauthorized: false // Helps avoid SSL/TLS rejection on some server hosts
  },
  connectionTimeout: 10000, // 10 seconds timeout for establishing connection
  greetingTimeout: 10000,    // 10 seconds timeout for greeting
  socketTimeout: 15000       // 15 seconds timeout for socket inactivity
});

// Verify connection configuration on startup with retry
const verifyTransporter = (attempt = 1, maxAttempts = 3) => {
  console.log(`[SMTP] Verifying transporter connection (Attempt ${attempt}/${maxAttempts})...`);
  transporter.verify((error, success) => {
    if (error) {
      console.error(`[SMTP] Verification attempt ${attempt} failed:`, error.message);
      if (attempt < maxAttempts) {
        const delay = attempt * 2000;
        console.log(`[SMTP] Retrying verification in ${delay}ms...`);
        setTimeout(() => verifyTransporter(attempt + 1, maxAttempts), delay);
      } else {
        console.error("[SMTP] All transporter verification attempts failed. Production environment emails may fail.");
      }
    } else {
      console.log("[SMTP] Server is ready to take our messages");
    }
  });
};

verifyTransporter();

const sendEmail = async (options) => {
  const mailOptions = {
    from: `"CortexClash" <${process.env.SMTP_EMAIL}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html || `<p>${options.message}</p>`,
  };

  const maxRetries = 3;
  let delay = 1000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`[SMTP] Sending email to ${options.email} (Attempt ${attempt}/${maxRetries})...`);
    try {
      const info = await transporter.sendMail(mailOptions);
      console.log("[SMTP] Email sent successfully. Message ID:", info.messageId);
      return info;
    } catch (error) {
      console.error(`[SMTP] Attempt ${attempt} failed to send email to ${options.email}. Error:`, error.message);
      
      if (attempt === maxRetries) {
        throw error;
      }
      
      console.log(`[SMTP] Retrying email delivery in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= 2; // Exponential backoff
    }
  }
};

module.exports = sendEmail;

