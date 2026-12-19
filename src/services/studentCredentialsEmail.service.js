import nodemailer from "nodemailer";

let cachedTransporter;

const requiredEnv = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "SMTP_FROM",
];

function getTransporter() {
  const missing = requiredEnv.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`SMTP configuration missing: ${missing.join(", ")}`);
  }

  if (!cachedTransporter) {
    const port = Number(process.env.SMTP_PORT);
    const secure =
      String(process.env.SMTP_SECURE).toLowerCase() === "true" || port === 465;

    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      requireTLS: !secure,
      tls: {
        rejectUnauthorized: true,
        minVersion: "TLSv1.2",
      },
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  return cachedTransporter;
}

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

class StudentCredentialsEmailService {
  async sendPasswordResetLink({ email, fullName, resetUrl }) {
    if (!email || !resetUrl) {
      throw new Error("Email and reset URL are required.");
    }

    const transporter = getTransporter();
    const safeName = escapeHtml(fullName || "User");
    const safeUrl = escapeHtml(resetUrl);

    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: email,
        subject: "Reset your Mentor–Mentee Portal password",
        text: [
          `Hello ${fullName || "User"},`,
          "",
          "We received a request to reset your Mentor–Mentee Portal password.",
          "Use the following link to choose a new password:",
          resetUrl,
          "",
          "This link expires in 30 minutes and can only be used once.",
          "If you did not request this, you can ignore this email.",
        ].join("\n"),
        html: `
          <!doctype html>
          <html lang="en">
            <body style="margin:0;padding:28px;background:#f3f6fb;font-family:Arial,sans-serif;color:#172033">
              <div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e1e7f0;border-radius:14px;padding:28px">
                <h2 style="color:#102344">Mentor–Mentee Portal</h2>
                <p>Hello ${safeName},</p>
                <p>We received a request to reset your account password.</p>
                <p style="margin:28px 0">
                  <a href="${safeUrl}" style="background:#2563eb;color:#fff;text-decoration:none;padding:13px 22px;border-radius:7px;display:inline-block;font-weight:600">
                    Reset Password
                  </a>
                </p>
                <p style="font-size:13px;color:#536176">This link expires in 30 minutes and can only be used once.</p>
                <p style="font-size:13px;color:#536176">If you did not request this, ignore this email. Your password will remain unchanged.</p>
                <hr style="border:0;border-top:1px solid #e8edf4;margin:24px 0">
                <p style="font-size:12px;color:#8792a3">Mentor–Mentee Portal | Account Security</p>
              </div>
            </body>
          </html>
        `,
      });
    } catch {
      throw new Error("Failed to send password reset email.");
    }
  }
}

export default new StudentCredentialsEmailService();