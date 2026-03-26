const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

const sendEmail = async (options) => {
  try {
    console.log("Sending email via Resend to:", options.email);

    await resend.emails.send({
      from: "onboarding@resend.dev",
      to: options.email,
      subject: options.subject,
      text: options.message,
    });

    console.log("Email sent successfully (Resend)");

  } catch (error) {
    console.error("Resend Email Error:", error);
    throw error;
  }
};

module.exports = sendEmail;