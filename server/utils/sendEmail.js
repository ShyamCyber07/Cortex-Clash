const dns = require("dns");
const nodemailer = require("nodemailer");

console.log("[SMTP] Initializing SMTP Transporter...");
console.log("[SMTP] Provider: Gmail");
console.log("[SMTP] Host: smtp.gmail.com");
console.log("[SMTP] Port: 587");
console.log("[SMTP] Secure: false (STARTTLS)");

// --- DNS Monkey-patches to force IPv4 and disable IPv6 for smtp.gmail.com (for Render compatibility) ---
const SMTP_HOST = "smtp.gmail.com";

const originalLookup = dns.lookup;
dns.lookup = function(hostname, options, callback) {
  if (typeof options === "function") {
    callback = options;
    options = {};
  }
  
  if (hostname === SMTP_HOST) {
    const opts = typeof options === "object" ? { ...options } : {};
    opts.family = 4; // Force IPv4 resolution
    return originalLookup.call(dns, hostname, opts, (err, addressOrAddresses, family) => {
      if (err) {
        console.error(`[SMTP DNS Lookup] Failed to resolve ${hostname}:`, err.message);
      } else {
        if (Array.isArray(addressOrAddresses)) {
          const ips = addressOrAddresses.map(a => `${a.address} (IPv${a.family})`).join(", ");
          console.log(`[SMTP DNS Lookup] Resolved ${hostname} to IPs: ${ips}`);
        } else {
          console.log(`[SMTP DNS Lookup] Resolved ${hostname} to IP: ${addressOrAddresses} (IPv${family})`);
        }
      }
      callback(err, addressOrAddresses, family);
    });
  }
  return originalLookup.call(dns, hostname, options, callback);
};

const originalResolve4 = dns.resolve4;
dns.resolve4 = function(hostname, callback) {
  if (hostname === SMTP_HOST) {
    return originalResolve4.call(dns, hostname, (err, addresses) => {
      if (err) {
        console.error(`[SMTP DNS Resolve4] Failed to resolve ${hostname}:`, err.message);
      } else if (addresses) {
        console.log(`[SMTP DNS Resolve4] Resolved ${hostname} to IPv4 addresses:`, addresses);
      }
      callback(err, addresses);
    });
  }
  return originalResolve4.call(dns, hostname, callback);
};

const originalResolve6 = dns.resolve6;
dns.resolve6 = function(hostname, callback) {
  if (hostname === SMTP_HOST) {
    console.log(`[SMTP DNS] Disabling IPv6 resolution (resolve6) for ${hostname}`);
    return callback(null, []);
  }
  return originalResolve6.call(dns, hostname, callback);
};

if (dns.Resolver && dns.Resolver.prototype) {
  const originalProtoResolve4 = dns.Resolver.prototype.resolve4;
  dns.Resolver.prototype.resolve4 = function(hostname, callback) {
    if (hostname === SMTP_HOST) {
      return originalProtoResolve4.call(this, hostname, (err, addresses) => {
        if (err) {
          console.error(`[SMTP DNS Resolver Proto Resolve4] Failed to resolve ${hostname}:`, err.message);
        } else if (addresses) {
          console.log(`[SMTP DNS Resolver Proto Resolve4] Resolved ${hostname} to IPv4 addresses:`, addresses);
        }
        callback(err, addresses);
      });
    }
    return originalProtoResolve4.call(this, hostname, callback);
  };

  const originalProtoResolve6 = dns.Resolver.prototype.resolve6;
  dns.Resolver.prototype.resolve6 = function(hostname, callback) {
    if (hostname === SMTP_HOST) {
      console.log(`[SMTP DNS] Disabling IPv6 resolution (Resolver Proto resolve6) for ${hostname}`);
      return callback(null, []);
    }
    return originalProtoResolve6.call(this, hostname, callback);
  };
}

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: 587,
  secure: false, // true for port 465, false for other ports (STARTTLS)
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false // Helps avoid SSL/TLS rejection on some server hosts
  },
  connectionTimeout: 10000, // 10 seconds timeout for establishing connection
  greetingTimeout: 10000,    // 10 seconds timeout for greeting
  socketTimeout: 15000       // 15 seconds timeout for socket inactivity
});

// Verify connection configuration on startup with retry and diagnostics
const verifyTransporter = (attempt = 1, maxAttempts = 3) => {
  console.log(`[SMTP] Verifying transporter connection (Attempt ${attempt}/${maxAttempts})...`);
  transporter.verify((error, success) => {
    if (error) {
      console.error(`[SMTP] Verification attempt ${attempt} failed:`, error.message);
      console.error("[SMTP] Diagnostics Details:", {
        code: error.code,
        command: error.command,
        address: error.address,
        port: error.port,
        message: error.message
      });
      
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
    from: `"CortexClash" <${process.env.EMAIL_USER}>`,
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
      console.error("[SMTP] Full Email Send Error Details:", error);
      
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

