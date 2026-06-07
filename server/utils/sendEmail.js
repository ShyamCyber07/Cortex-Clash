const dns = require("dns");
const net = require("net");
const tls = require("tls");
const nodemailer = require("nodemailer");

console.log("[SMTP] Initializing SMTP Transporter...");
console.log("[SMTP] Provider: Gmail");
console.log("[SMTP] Host: smtp.gmail.com");
console.log("[SMTP] Port: 587");
console.log("[SMTP] Secure: false (STARTTLS)");

// --- Render / Production Environment Variable Mappings ---
const user = process.env.EMAIL_USER || process.env.SMTP_EMAIL;
const pass = process.env.EMAIL_PASS || process.env.SMTP_PASSWORD;

console.log("[SMTP Configuration Audit]");
console.log(`- EMAIL_USER exists: ${!!process.env.EMAIL_USER}`);
console.log(`- SMTP_EMAIL exists: ${!!process.env.SMTP_EMAIL}`);
console.log(`- EMAIL_PASS exists: ${!!process.env.EMAIL_PASS}`);
console.log(`- SMTP_PASSWORD exists: ${!!process.env.SMTP_PASSWORD}`);
console.log(`- Final resolved auth.user: ${user ? "Defined (Not Empty)" : "Undefined"}`);
console.log(`- Final resolved auth.pass: ${pass ? "Defined (Not Empty)" : "Undefined"}`);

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
    console.log(`[SMTP DNS Stage] dns.lookup initiated for ${hostname}`);
    return originalLookup.call(dns, hostname, opts, (err, addressOrAddresses, family) => {
      if (err) {
        console.error(`[SMTP DNS Stage] Lookup failed for ${hostname}:`, err.message);
      } else {
        if (Array.isArray(addressOrAddresses)) {
          const ips = addressOrAddresses.map(a => `${a.address} (IPv${a.family})`).join(", ");
          console.log(`[SMTP DNS Stage] Resolved ${hostname} to IPs: ${ips}`);
        } else {
          console.log(`[SMTP DNS Stage] Resolved ${hostname} to IP: ${addressOrAddresses} (IPv${family})`);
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
    console.log(`[SMTP DNS Stage] dns.resolve4 initiated for ${hostname}`);
    return originalResolve4.call(dns, hostname, (err, addresses) => {
      if (err) {
        console.error(`[SMTP DNS Stage] Resolve4 failed for ${hostname}:`, err.message);
      } else if (addresses) {
        console.log(`[SMTP DNS Stage] Resolved ${hostname} to IPv4 addresses:`, addresses);
      }
      callback(err, addresses);
    });
  }
  return originalResolve4.call(dns, hostname, callback);
};

const originalResolve6 = dns.resolve6;
dns.resolve6 = function(hostname, callback) {
  if (hostname === SMTP_HOST) {
    console.log(`[SMTP DNS Stage] Disabling resolve6 lookup for ${hostname}`);
    return callback(null, []);
  }
  return originalResolve6.call(dns, hostname, callback);
};

if (dns.Resolver && dns.Resolver.prototype) {
  const originalProtoResolve4 = dns.Resolver.prototype.resolve4;
  dns.Resolver.prototype.resolve4 = function(hostname, callback) {
    if (hostname === SMTP_HOST) {
      console.log(`[SMTP DNS Stage] Resolver.prototype.resolve4 initiated for ${hostname}`);
      return originalProtoResolve4.call(this, hostname, (err, addresses) => {
        if (err) {
          console.error(`[SMTP DNS Stage] Resolver.prototype.resolve4 failed for ${hostname}:`, err.message);
        } else if (addresses) {
          console.log(`[SMTP DNS Stage] Resolver.prototype.resolve4 resolved to IPv4 addresses:`, addresses);
        }
        callback(err, addresses);
      });
    }
    return originalProtoResolve4.call(this, hostname, callback);
  };

  const originalProtoResolve6 = dns.Resolver.prototype.resolve6;
  dns.Resolver.prototype.resolve6 = function(hostname, callback) {
    if (hostname === SMTP_HOST) {
      console.log(`[SMTP DNS Stage] Disabling Resolver.prototype.resolve6 for ${hostname}`);
      return callback(null, []);
    }
    return originalProtoResolve6.call(this, hostname, callback);
  };
}

// --- Socket Connection Hooking for TCP and TLS handshakes ---
const originalNetConnect = net.connect;
net.connect = function(options, connectionListener) {
  const socket = originalNetConnect.apply(this, arguments);
  if (options && (options.host === SMTP_HOST || net.isIP(options.host))) {
    console.log(`[SMTP TCP Connection Stage] Socket connect requested. Target: ${options.host}:${options.port}`);
    
    socket.on("lookup", (err, address, family, host) => {
      console.log(`[SMTP TCP Connection Stage] Socket lookup event: err=${err ? err.message : null}, address=${address}, host=${host}`);
    });
    
    socket.on("connect", () => {
      console.log(`[SMTP TCP Connection Stage] TCP Connection established successfully to ${options.host}:${options.port}`);
    });
    
    socket.on("timeout", () => {
      console.warn(`[SMTP TCP Connection Stage] TCP Connection socket timeout reached!`);
    });
    
    socket.on("error", (err) => {
      console.error(`[SMTP TCP Connection Stage] Socket error: ${err.message}`);
    });
    
    socket.on("close", (hadError) => {
      console.log(`[SMTP TCP Connection Stage] Socket closed (hadError=${hadError})`);
    });
  }
  return socket;
};

const originalTlsConnect = tls.connect;
tls.connect = function(options, connectionListener) {
  const socket = originalTlsConnect.apply(this, arguments);
  const targetHost = options && (options.host || (options.socket && options.socket.remoteAddress));
  if (targetHost === SMTP_HOST || (options && options.servername === SMTP_HOST)) {
    console.log(`[SMTP TLS Upgrade Stage] TLS upgrade initiated for host: ${targetHost || SMTP_HOST}`);
    
    socket.on("secureConnect", () => {
      console.log(`[SMTP TLS Upgrade Stage] TLS handshake completed successfully! Connection is now secure.`);
    });
    
    socket.on("timeout", () => {
      console.warn(`[SMTP TLS Upgrade Stage] TLS connection timeout reached!`);
    });
    
    socket.on("error", (err) => {
      console.error(`[SMTP TLS Upgrade Stage] TLS handshake error: ${err.message}`);
    });
    
    socket.on("close", (hadError) => {
      console.log(`[SMTP TLS Upgrade Stage] TLS socket closed (hadError=${hadError})`);
    });
  }
  return socket;
};

// --- Transporter Options Definition ---
const transporterOptions = {
  host: SMTP_HOST,
  port: 587,
  secure: false, // true for port 465, false for other ports (STARTTLS)
  auth: {
    user: user,
    pass: pass,
  },
  tls: {
    rejectUnauthorized: false // Helps avoid SSL/TLS rejection on some server hosts
  },
  connectionTimeout: 10000, // 10 seconds timeout for establishing connection
  greetingTimeout: 10000,    // 10 seconds timeout for greeting
  socketTimeout: 15000       // 15 seconds timeout for socket inactivity
};

// Log transporter options at startup (excluding password)
const loggedOptions = {
  ...transporterOptions,
  auth: {
    user: transporterOptions.auth.user ? transporterOptions.auth.user : undefined,
    pass: transporterOptions.auth.pass ? "[HIDDEN]" : undefined
  }
};
console.log("[SMTP] Transporter Options configured:", JSON.stringify(loggedOptions, null, 2));

const transporter = nodemailer.createTransport(transporterOptions);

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
    from: `"CortexClash" <${user}>`,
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
