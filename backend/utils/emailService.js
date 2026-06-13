const { Resend } = require("resend");

const RESEND_FROM = "Prashant Opticals <team@prashantopticals.in>";
const resendApiKey = process.env.RESEND_API_KEY;
const resend = resendApiKey ? new Resend(resendApiKey) : null;

const getEmailConfigSummary = () => ({
  provider: "resend",
  apiKeyConfigured: Boolean(process.env.RESEND_API_KEY),
});

const verifyEmailTransport = async () => {
  const config = getEmailConfigSummary();
  if (!config.apiKeyConfigured) {
    return {
      ok: false,
      config,
      error: {
        message: "RESEND_API_KEY is not configured",
      },
    };
  }

  return { ok: true, config };
};

const sendEmail = async ({ to, subject, html, from = RESEND_FROM }) => {
  if (!resend) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  await resend.emails.send({
    from,
    to,
    subject,
    html,
  });
};

// Generate 6-digit OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Send OTP email
const sendOTPEmail = async (email, otp) => {
  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: "Verify Your Email - Prashant Opticals",
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f6f8f8; margin: 0; padding: 20px; }
          .container { max-width: 500px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #1f7a7a 0%, #165f5f 100%); color: white; padding: 30px; text-align: center; }
          .header h1 { margin: 0; font-size: 24px; }
          .content { padding: 40px 30px; text-align: center; }
          .otp-box { background: #f6f8f8; border-radius: 12px; padding: 25px; margin: 25px 0; }
          .otp-code { font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1f7a7a; }
          .message { color: #666; line-height: 1.6; }
          .footer { padding: 20px; text-align: center; color: #999; font-size: 12px; border-top: 1px solid #eee; }
          .warning { color: #e74c3c; font-size: 13px; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>&#128083; Prashant Opticals</h1>
          </div>
          <div class="content">
            <p class="message">Welcome! Please use the verification code below to complete your registration:</p>
            <div class="otp-box">
              <div class="otp-code">${otp}</div>
            </div>
            <p class="message">This code will expire in <strong>10 minutes</strong>.</p>
            <p class="warning">If you didn't request this code, please ignore this email.</p>
          </div>
          <div class="footer">
            &copy; 2026 Prashant Opticals. All rights reserved.
          </div>
        </div>
      </body>
      </html>
    `,
  };

  try {
    await sendEmail(mailOptions);
    return true;
  } catch (error) {
    console.error("OTP email sending failed:", error);
    throw new Error("Failed to send verification email");
  }
};

// Send Order Confirmation Email
const sendOrderConfirmationEmail = async (email, orderData) => {
  const { orderId, customerName, items, totalAmount, pickupDate } = orderData;

  const formattedPickupDate = new Date(pickupDate).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const itemsHTML = items
    .map(
      (item) => `
    <tr>
      <td style="padding: 15px; border-bottom: 1px solid #eee;">
        <p style="margin: 0; font-weight: 600; color: #333;">${item.name}</p>
      </td>
      <td style="padding: 15px; border-bottom: 1px solid #eee; text-align: right; font-weight: 600; color: #1f7a7a;">&#8377;${item.price}</td>
    </tr>
  `,
    )
    .join("");

  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Order Confirmed! #${orderId.slice(-8).toUpperCase()} - Prashant Opticals`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Segoe UI', sans-serif; background-color: #f6f8f8; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #1f7a7a 0%, #165f5f 100%); color: white; padding: 30px; text-align: center; }
          .content { padding: 30px; }
          .order-id-box { background: #f6f8f8; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 25px; }
          .order-number { font-size: 24px; font-weight: bold; color: #1f7a7a; margin: 0; letter-spacing: 2px; }
          .items-table { width: 100%; border-collapse: collapse; }
          .total-row td { padding: 15px; font-weight: bold; background: #f6f8f8; }
          .pickup-box { background: linear-gradient(135deg, #e8f5f5, #d0eded); border-radius: 12px; padding: 20px; margin: 25px 0; border-left: 4px solid #1f7a7a; }
          .pickup-date { font-size: 18px; font-weight: bold; color: #1f7a7a; margin: 0; }
          .warning-box { background: #fff3e0; border-left: 4px solid #ff9800; padding: 15px; border-radius: 8px; margin: 20px 0; }
          .footer { padding: 25px; text-align: center; color: #999; font-size: 12px; border-top: 1px solid #eee; background: #fafafa; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin:0;">&#128083; Prashant Opticals</h1>
            <p style="margin:10px 0 0; opacity:0.9;">&#10003; Order Confirmed</p>
          </div>
          <div class="content">
            <p style="font-size:18px; color:#333;">Hi ${customerName}! &#128075;</p>
            <p style="color:#666; line-height:1.6;">Thank you for your reservation! Here are your order details:</p>
            <div class="order-id-box">
              <p style="font-size:14px;color:#666;margin:0 0 5px;">Order ID</p>
              <p class="order-number">#${orderId.slice(-8).toUpperCase()}</p>
            </div>
            <p style="font-size:14px;font-weight:600;color:#999;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #f0f0f0;padding-bottom:10px;">Reserved Items</p>
            <table class="items-table">
              ${itemsHTML}
              <tr class="total-row">
                <td>Total Amount</td>
                <td style="text-align:right;color:#1f7a7a;font-size:20px;">&#8377;${totalAmount}</td>
              </tr>
            </table>
            <div class="pickup-box">
              <p style="font-size:12px;color:#666;text-transform:uppercase;margin:0 0 8px;">&#128197; Pickup Date</p>
              <p class="pickup-date">${formattedPickupDate}</p>
              <p style="font-size:13px;color:#666;margin:10px 0 0;">Please visit our store to collect your items. Bring a valid ID.</p>
            </div>
            <div class="warning-box">
              <p style="margin:0;color:#e65100;font-size:14px;">&#9888;&#65039; <strong>Important:</strong> Please pick up your items by the scheduled date or your reservation may be cancelled.</p>
            </div>
            <p style="text-align:center;color:#333;font-weight:600;margin-top:20px;">&#128222; Questions? Call us: +91 98765 43210</p>
          </div>
          <div class="footer">
            <p style="margin:0;">&copy; 2026 Prashant Opticals. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
  };

  try {
    await sendEmail(mailOptions);
    console.log("Order confirmation email sent to:", email);
    return true;
  } catch (error) {
    console.error("Order confirmation email failed:", error);
    return false;
  }
};

// Send Appointment Confirmation Email
const sendAppointmentConfirmationEmail = async (email, appointmentData) => {
  const { appointmentId, customerName, date, timeSlot, type } = appointmentData;

  const formattedDate = new Date(date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Appointment Confirmed! - ${formattedDate} - Prashant Opticals`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Segoe UI', sans-serif; background-color: #f6f8f8; margin: 0; padding: 20px; }
          .container { max-width: 500px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #1f7a7a 0%, #165f5f 100%); color: white; padding: 30px; text-align: center; }
          .content { padding: 30px; }
          .appointment-card { background: linear-gradient(135deg, #e8f5f5, #d0eded); border-radius: 12px; padding: 25px; text-align: center; margin: 20px 0; }
          .appointment-date { font-size: 22px; font-weight: bold; color: #1f7a7a; margin: 0 0 10px 0; }
          .appointment-time { font-size: 16px; color: #333; margin: 0; }
          .appointment-type { display: inline-block; background: #1f7a7a; color: white; padding: 8px 16px; border-radius: 20px; margin-top: 15px; font-size: 14px; }
          .message { color: #666; line-height: 1.6; }
          .footer { padding: 20px; text-align: center; color: #999; font-size: 12px; border-top: 1px solid #eee; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin:0;">&#128083; Prashant Opticals</h1>
            <p style="margin: 10px 0 0; opacity:0.9;">Appointment Confirmed! &#10003;</p>
          </div>
          <div class="content">
            <p class="message">Hi ${customerName}! &#128075;</p>
            <p class="message">Your eye check-up appointment has been scheduled. We look forward to seeing you!</p>
            <div class="appointment-card">
              <p class="appointment-date">&#128197; ${formattedDate}</p>
              <p class="appointment-time">&#128336; ${timeSlot}</p>
              <span class="appointment-type">${type || "Eye Check-up"}</span>
            </div>
            <p class="message"><strong>Appointment ID:</strong> #${appointmentId.slice(-8).toUpperCase()}</p>
            <p class="message" style="margin-top:20px;">
              <strong>What to bring:</strong><br>
              &bull; Valid ID proof<br>
              &bull; Previous prescription (if any)<br>
              &bull; Current eyewear (if any)
            </p>
            <p class="message" style="margin-top:20px;text-align:center;">
              Need to reschedule?<br>
              <strong>&#128222; Call us: +91 98765 43210</strong>
            </p>
          </div>
          <div class="footer">
            &copy; 2026 Prashant Opticals. All rights reserved.
          </div>
        </div>
      </body>
      </html>
    `,
  };

  try {
    await sendEmail(mailOptions);
    console.log("Appointment confirmation email sent to:", email);
    return true;
  } catch (error) {
    console.error("Appointment confirmation email failed:", error);
    return false;
  }
};

// Send Order Completion Email (when admin marks as collected)
const sendOrderCompletionEmail = async (email, orderData) => {
  const { orderId, customerName, items, totalAmount } = orderData;

  const itemsHTML = items.map(item => `
    <tr>
      <td style="padding: 12px 15px; border-bottom: 1px solid #eee;">
        <p style="margin: 0; font-weight: 600; color: #333;">${item.name}</p>
      </td>
      <td style="padding: 12px 15px; border-bottom: 1px solid #eee; text-align: right; font-weight: 600; color: #1f7a7a;">&#8377;${item.price}</td>
    </tr>
  `).join('');

  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Purchase Complete! Order #${orderId.slice(-8).toUpperCase()} - Prashant Opticals`,
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: 'Segoe UI', sans-serif; background-color: #f6f8f8; margin: 0; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
          <div style="background: linear-gradient(135deg, #1f7a7a 0%, #165f5f 100%); color: white; padding: 30px; text-align: center;">
            <h1 style="margin: 0; font-size: 28px;">&#128083; Prashant Opticals</h1>
            <p style="margin: 10px 0 0; opacity: 0.9; font-size: 16px;">&#10003; Purchase Completed!</p>
          </div>
          <div style="padding: 30px;">
            <p style="font-size: 18px; color: #333;">Hi ${customerName}! &#127881;</p>
            <p style="color: #666; line-height: 1.6;">Great news — your items have been successfully collected. Thank you for choosing Prashant Opticals!</p>
            <div style="background: #f6f8f8; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 25px;">
              <p style="font-size: 13px; color: #999; margin: 0 0 5px; text-transform: uppercase; letter-spacing: 1px;">Order ID</p>
              <p style="font-size: 24px; font-weight: bold; color: #1f7a7a; margin: 0; letter-spacing: 2px;">#${orderId.slice(-8).toUpperCase()}</p>
            </div>
            <p style="font-size: 13px; font-weight: 600; color: #999; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">Collected Items</p>
            <table style="width: 100%; border-collapse: collapse;">
              ${itemsHTML}
              <tr>
                <td style="padding: 15px; font-weight: bold; background: #f6f8f8;">Total Paid</td>
                <td style="padding: 15px; text-align: right; font-weight: bold; background: #f6f8f8; color: #1f7a7a; font-size: 20px;">&#8377;${totalAmount}</td>
              </tr>
            </table>
            <div style="background: linear-gradient(135deg, #e8f5f5, #d0eded); border-left: 4px solid #1f7a7a; border-radius: 8px; padding: 18px; margin: 25px 0;">
              <p style="margin: 0; color: #1f7a7a; font-weight: 600;">&#127775; We hope you love your new eyewear!</p>
              <p style="margin: 8px 0 0; color: #666; font-size: 14px;">If you need adjustments or any help, feel free to visit us or call: <strong>+91 98765 43210</strong></p>
            </div>
          </div>
          <div style="padding: 20px; text-align: center; color: #999; font-size: 12px; border-top: 1px solid #eee; background: #fafafa;">
            &copy; 2026 Prashant Opticals. All rights reserved.
          </div>
        </div>
      </body>
      </html>
    `,
  };

  try {
    await sendEmail(mailOptions);
    console.log('Order completion email sent to:', email);
    return true;
  } catch (error) {
    console.error('Order completion email failed:', error);
    return false;
  }
};

// Send Ready for Pickup Email (when admin marks order ready)
const sendOrderReadyForPickupEmail = async (email, orderData) => {
  const { orderId, customerName, items, totalAmount, pickupDate } = orderData;

  const formattedPickupDate = pickupDate
    ? new Date(pickupDate).toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "As per your selected slot";

  const itemsHTML = items
    .map(
      (item) => `
    <tr>
      <td style="padding: 12px 15px; border-bottom: 1px solid #eee;">
        <p style="margin: 0; font-weight: 600; color: #333;">${item.name}</p>
      </td>
      <td style="padding: 12px 15px; border-bottom: 1px solid #eee; text-align: right; font-weight: 600; color: #1f7a7a;">&#8377;${item.price}</td>
    </tr>
  `,
    )
    .join("");

  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Ready for Pickup! Order #${orderId.slice(-8).toUpperCase()} - Prashant Opticals`,
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: 'Segoe UI', sans-serif; background-color: #f6f8f8; margin: 0; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
          <div style="background: linear-gradient(135deg, #1f7a7a 0%, #165f5f 100%); color: white; padding: 30px; text-align: center;">
            <h1 style="margin: 0; font-size: 28px;">&#128083; Prashant Opticals</h1>
            <p style="margin: 10px 0 0; opacity: 0.9; font-size: 16px;">&#128230; Your order is ready for pickup</p>
          </div>
          <div style="padding: 30px;">
            <p style="font-size: 18px; color: #333;">Hi ${customerName}! &#128075;</p>
            <p style="color: #666; line-height: 1.6;">Great news. Your order is prepared and waiting for you at our store.</p>
            <div style="background: #f6f8f8; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 25px;">
              <p style="font-size: 13px; color: #999; margin: 0 0 5px; text-transform: uppercase; letter-spacing: 1px;">Order ID</p>
              <p style="font-size: 24px; font-weight: bold; color: #1f7a7a; margin: 0; letter-spacing: 2px;">#${orderId.slice(-8).toUpperCase()}</p>
            </div>
            <div style="background: linear-gradient(135deg, #e8f5f5, #d0eded); border-left: 4px solid #1f7a7a; border-radius: 8px; padding: 18px; margin: 20px 0;">
              <p style="margin: 0; color: #1f7a7a; font-weight: 700;">&#128197; Pickup Date: ${formattedPickupDate}</p>
              <p style="margin: 8px 0 0; color: #666; font-size: 14px;">Please carry a valid ID at the time of pickup.</p>
            </div>
            <p style="font-size: 13px; font-weight: 600; color: #999; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">Order Items</p>
            <table style="width: 100%; border-collapse: collapse;">
              ${itemsHTML}
              <tr>
                <td style="padding: 15px; font-weight: bold; background: #f6f8f8;">Total Amount</td>
                <td style="padding: 15px; text-align: right; font-weight: bold; background: #f6f8f8; color: #1f7a7a; font-size: 20px;">&#8377;${totalAmount}</td>
              </tr>
            </table>
            <p style="text-align: center; color: #333; font-weight: 600; margin-top: 24px;">Need help? &#128222; +91 98765 43210</p>
          </div>
          <div style="padding: 20px; text-align: center; color: #999; font-size: 12px; border-top: 1px solid #eee; background: #fafafa;">
            &copy; 2026 Prashant Opticals. All rights reserved.
          </div>
        </div>
      </body>
      </html>
    `,
  };

  try {
    await sendEmail(mailOptions);
    return true;
  } catch (error) {
    console.error('Order ready-for-pickup email failed:', error);
    return false;
  }
};

// Send Order Cancelled Email (auto-cancel for no-show)
const sendOrderCancelledEmail = async (email, orderData) => {
  const { orderId, customerName, items, totalAmount, pickupDate } = orderData;

  const formattedPickupDate = new Date(pickupDate).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  const itemsHTML = items.map(item => `
    <tr>
      <td style="padding: 12px 15px; border-bottom: 1px solid #eee;">
        <p style="margin: 0; font-weight: 600; color: #333;">${item.name}</p>
      </td>
      <td style="padding: 12px 15px; border-bottom: 1px solid #eee; text-align: right; color: #999;">&#8377;${item.price}</td>
    </tr>
  `).join('');

  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Reservation Cancelled - Order #${orderId.slice(-8).toUpperCase()} - Prashant Opticals`,
    html: `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: 'Segoe UI', sans-serif; background-color: #f6f8f8; margin: 0; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
          <div style="background: linear-gradient(135deg, #c0392b 0%, #96281b 100%); color: white; padding: 30px; text-align: center;">
            <h1 style="margin: 0; font-size: 28px;">&#128083; Prashant Opticals</h1>
            <p style="margin: 10px 0 0; opacity: 0.9; font-size: 16px;">&#10060; Reservation Cancelled</p>
          </div>
          <div style="padding: 30px;">
            <p style="font-size: 18px; color: #333;">Hi ${customerName},</p>
            <p style="color: #666; line-height: 1.6;">Your reservation has been <strong>automatically cancelled</strong> because the items were not picked up by the scheduled pickup date.</p>
            <div style="background: #fff5f5; border-left: 4px solid #e74c3c; border-radius: 8px; padding: 18px; margin: 20px 0;">
              <p style="margin: 0; color: #c0392b; font-weight: 600;">&#128197; Scheduled Pickup: ${formattedPickupDate}</p>
              <p style="margin: 8px 0 0; color: #666; font-size: 14px;">Order ID: <strong>#${orderId.slice(-8).toUpperCase()}</strong></p>
            </div>
            <p style="font-size: 13px; font-weight: 600; color: #999; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">Cancelled Items</p>
            <table style="width: 100%; border-collapse: collapse;">
              ${itemsHTML}
              <tr>
                <td style="padding: 15px; font-weight: bold; background: #f6f8f8;">Total</td>
                <td style="padding: 15px; text-align: right; font-weight: bold; background: #f6f8f8; color: #999; font-size: 18px;">&#8377;${totalAmount}</td>
              </tr>
            </table>
            <div style="background: #fff8e1; border-left: 4px solid #ffc107; border-radius: 8px; padding: 18px; margin: 25px 0;">
              <p style="margin: 0; color: #e65100; font-weight: 600;">&#128722; Want to reserve again?</p>
              <p style="margin: 8px 0 0; color: #666; font-size: 14px;">You can place a new reservation anytime on our website, or visit our store directly. We'd love to have you!</p>
            </div>
            <p style="text-align: center; color: #333; font-weight: 600;">&#128222; Questions? Call us: +91 98765 43210</p>
          </div>
          <div style="padding: 20px; text-align: center; color: #999; font-size: 12px; border-top: 1px solid #eee; background: #fafafa;">
            &copy; 2026 Prashant Opticals. All rights reserved.
          </div>
        </div>
      </body>
      </html>
    `,
  };

  try {
    await sendEmail(mailOptions);
    console.log('Order cancelled email sent to:', email);
    return true;
  } catch (error) {
    console.error('Order cancelled email failed:', error);
    return false;
  }
};

const sendReservationCancelledByUserEmail = async (email, orderData) => {
  const { orderId, customerName, items, totalAmount, pickupDate } = orderData;
  const formattedPickupDate = pickupDate
    ? new Date(pickupDate).toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "N/A";

  const itemsHTML = (items || [])
    .map(
      (item) => `
    <tr>
      <td style="padding: 12px 15px; border-bottom: 1px solid #eee;">${item.name || "Reserved Item"}</td>
      <td style="padding: 12px 15px; border-bottom: 1px solid #eee; text-align: right;">&#8377;${item.price || 0}</td>
    </tr>
  `,
    )
    .join("");

  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Reservation Cancelled by You - Order #${(orderId || "").slice(-8).toUpperCase()}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 640px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #c62828; margin-top: 0;">Your Reservation Was Cancelled</h2>
        <p>Hi ${customerName || "Customer"},</p>
        <p>This confirms that you cancelled your reservation.</p>
        <ul style="list-style: none; padding: 0; line-height: 1.8;">
          <li><strong>Order ID:</strong> #${(orderId || "").slice(-8).toUpperCase()}</li>
          <li><strong>Pickup Date:</strong> ${formattedPickupDate}</li>
          <li><strong>Total Amount:</strong> &#8377;${totalAmount || 0}</li>
        </ul>
        ${
          itemsHTML
            ? `<table style="width:100%; border-collapse: collapse; margin-top: 8px;">${itemsHTML}</table>`
            : ""
        }
        <p style="margin-top: 16px;">You can place a new reservation any time from our store page.</p>
      </div>
    `,
  };

  try {
    await sendEmail(mailOptions);
    return true;
  } catch (err) {
    console.error("Reservation cancelled (customer) email failed:", err);
    return false;
  }
};

const sendReservationCancelledAdminEmail = async (adminEmails, orderData) => {
  const {
    orderId,
    customerName,
    customerEmail,
    customerPhone,
    items,
    pickupDate,
    totalAmount,
    cancelledBy,
  } = orderData;

  const formattedPickupDate = pickupDate
    ? new Date(pickupDate).toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "N/A";

  const itemsHTML = (items || [])
    .map((item) => `<li>${item.name || "Reserved Item"} - &#8377;${item.price || 0}</li>`)
    .join("");

  const mailOptions = {
    from: RESEND_FROM,
    to: adminEmails,
    subject: `Reservation Cancelled - Order #${(orderId || "").slice(-8).toUpperCase()}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 680px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #c62828; margin-top: 0;">Reservation Cancelled</h2>
        <p>An active reservation was cancelled.</p>
        <ul style="list-style: none; padding: 0; line-height: 1.8;">
          <li><strong>Order ID:</strong> #${(orderId || "").slice(-8).toUpperCase()}</li>
          <li><strong>Cancelled By:</strong> ${cancelledBy || "User/Admin"}</li>
          <li><strong>Customer Name:</strong> ${customerName || "N/A"}</li>
          <li><strong>Email:</strong> ${customerEmail || "N/A"}</li>
          <li><strong>Phone:</strong> ${customerPhone || "N/A"}</li>
          <li><strong>Pickup Date:</strong> ${formattedPickupDate}</li>
          <li><strong>Total Amount:</strong> &#8377;${totalAmount || 0}</li>
        </ul>
        ${itemsHTML ? `<h3 style="margin-bottom: 8px;">Items</h3><ul>${itemsHTML}</ul>` : ""}
      </div>
    `,
  };

  try {
    if (adminEmails.length > 0) await sendEmail(mailOptions);
    return true;
  } catch (err) {
    console.error("Reservation cancelled (admin) email failed:", err);
    return false;
  }
};

const sendNewAppointmentAdminEmail = async (adminEmails, appointmentData) => {
  const { customerName, customerEmail, customerPhone, date, timeSlot, type, reason } = appointmentData;
  const formattedDate = new Date(date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  
  const mailOptions = {
    from: RESEND_FROM,
    to: adminEmails,
    subject: `New Appointment Booked - ${customerName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #1f7a7a;">New Appointment Alert!</h2>
        <p>A new eye checkup/consultation appointment has been booked.</p>
        <ul style="list-style: none; padding: 0; line-height: 1.8;">
          <li><strong>Patient Name:</strong> ${customerName}</li>
          <li><strong>Email:</strong> ${customerEmail}</li>
          <li><strong>Phone:</strong> ${customerPhone}</li>
          <li><strong>Date:</strong> ${formattedDate}</li>
          <li><strong>Time:</strong> ${timeSlot}</li>
          <li><strong>Type:</strong> ${type || 'Eye Checkup'}</li>
          <li><strong>Reason:</strong> ${reason || 'N/A'}</li>
        </ul>
        <p>Please review it in the Admin Dashboard.</p>
      </div>
    `,
  };
  try {
    if(adminEmails.length > 0) await sendEmail(mailOptions);
  } catch (err) { console.error('Admin appt email failed:', err); }
};

const sendAppointmentAutoCancelledAdminEmail = async (adminEmails, appointmentData) => {
  const {
    customerName,
    customerEmail,
    customerPhone,
    date,
    timeSlot,
    reason,
    cancellationReason,
  } = appointmentData;

  const formattedDate = new Date(date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const mailOptions = {
    from: RESEND_FROM,
    to: adminEmails,
    subject: `Auto-Cancelled Appointment (No-Show) - ${customerName || 'Customer'}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 680px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #c62828; margin-top: 0;">Appointment Auto-Cancelled</h2>
        <p>An appointment was <strong>automatically cancelled</strong> because the customer did not visit within the allocated time.</p>
        <ul style="list-style: none; padding: 0; line-height: 1.8;">
          <li><strong>Customer Name:</strong> ${customerName || 'N/A'}</li>
          <li><strong>Email:</strong> ${customerEmail || 'N/A'}</li>
          <li><strong>Phone:</strong> ${customerPhone || 'N/A'}</li>
          <li><strong>Date:</strong> ${formattedDate}</li>
          <li><strong>Time Slot:</strong> ${timeSlot || 'N/A'}</li>
          <li><strong>Appointment Type:</strong> ${reason || 'Eye Checkup'}</li>
          <li><strong>Cancellation Reason:</strong> ${cancellationReason || 'No-show / missed slot'}</li>
        </ul>
        <p>Please review it in the Admin Dashboard.</p>
      </div>
    `,
  };

  try {
    if (adminEmails.length > 0) await sendEmail(mailOptions);
    return true;
  } catch (err) {
    console.error('Admin appt auto-cancel email failed:', err);
    return false;
  }
};

const sendAppointmentCancelledAdminEmail = async (adminEmails, appointmentData) => {
  const {
    customerName,
    customerEmail,
    customerPhone,
    date,
    timeSlot,
    reason,
    cancellationReason,
    cancelledBy,
  } = appointmentData;

  const formattedDate = new Date(date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const mailOptions = {
    from: RESEND_FROM,
    to: adminEmails,
    subject: `Appointment Cancelled - ${customerName || "Customer"}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 680px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #c62828; margin-top: 0;">Appointment Cancelled</h2>
        <p>An active appointment was cancelled.</p>
        <ul style="list-style: none; padding: 0; line-height: 1.8;">
          <li><strong>Cancelled By:</strong> ${cancelledBy || "User/Admin"}</li>
          <li><strong>Customer Name:</strong> ${customerName || "N/A"}</li>
          <li><strong>Email:</strong> ${customerEmail || "N/A"}</li>
          <li><strong>Phone:</strong> ${customerPhone || "N/A"}</li>
          <li><strong>Date:</strong> ${formattedDate}</li>
          <li><strong>Time Slot:</strong> ${timeSlot || "N/A"}</li>
          <li><strong>Type:</strong> ${reason || "Eye Checkup"}</li>
          <li><strong>Reason:</strong> ${cancellationReason || "N/A"}</li>
        </ul>
      </div>
    `,
  };

  try {
    if (adminEmails.length > 0) await sendEmail(mailOptions);
    return true;
  } catch (err) {
    console.error("Appointment cancelled (admin) email failed:", err);
    return false;
  }
};

const sendNewReservationAdminEmail = async (adminEmails, orderData) => {
  const { customerName, customerEmail, customerPhone, items, pickupDate, totalAmount } = orderData;
  const formattedDate = new Date(pickupDate).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  
  const itemsHTML = items.map(item => `<li>${item.name} - &#8377;${item.price}</li>`).join('');

  const mailOptions = {
    from: RESEND_FROM,
    to: adminEmails,
    subject: `New Frame Reservation - ${customerName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #1f7a7a;">New Reservation Alert!</h2>
        <p>A new spectacle reservation has been created. Please keep the items ready in-store.</p>
        <ul style="list-style: none; padding: 0; line-height: 1.8;">
          <li><strong>Customer Name:</strong> ${customerName}</li>
          <li><strong>Email:</strong> ${customerEmail}</li>
          <li><strong>Phone:</strong> ${customerPhone}</li>
          <li><strong>Expected Pickup Date:</strong> ${formattedDate}</li>
        </ul>
        <h3>Reserved Items:</h3>
        <ul>${itemsHTML}</ul>
        <p><strong>Total Amount:</strong> &#8377;${totalAmount}</p>
        <p>Please review details in the Admin Dashboard.</p>
      </div>
    `,
  };
  try {
    if(adminEmails.length > 0) await sendEmail(mailOptions);
  } catch (err) { console.error('Admin res email failed:', err); }
};

const sendReservationAutoExpiredAdminEmail = async (adminEmails, orderData) => {
  const { orderId, customerName, customerEmail, customerPhone, items, pickupDate, totalAmount } = orderData;
  const formattedDate = new Date(pickupDate).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const itemsHTML = (items || []).map(item => `<li>${item.name} - &#8377;${item.price}</li>`).join('');

  const mailOptions = {
    from: RESEND_FROM,
    to: adminEmails,
    subject: `Auto-Expired Reservation - Order #${(orderId || '').slice(-8).toUpperCase()}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 680px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #c62828; margin-top: 0;">Reservation Auto-Expired</h2>
        <p>A reservation was <strong>automatically expired</strong> because it was not collected by the scheduled pickup date.</p>
        <ul style="list-style: none; padding: 0; line-height: 1.8;">
          <li><strong>Order ID:</strong> #${(orderId || '').slice(-8).toUpperCase()}</li>
          <li><strong>Customer Name:</strong> ${customerName || 'N/A'}</li>
          <li><strong>Email:</strong> ${customerEmail || 'N/A'}</li>
          <li><strong>Phone:</strong> ${customerPhone || 'N/A'}</li>
          <li><strong>Scheduled Pickup:</strong> ${formattedDate}</li>
          <li><strong>Total Amount:</strong> &#8377;${totalAmount || 0}</li>
        </ul>
        ${itemsHTML ? `<h3 style="margin-bottom: 8px;">Items</h3><ul>${itemsHTML}</ul>` : ''}
        <p>Please review it in the Admin Dashboard.</p>
      </div>
    `,
  };

  try {
    if (adminEmails.length > 0) await sendEmail(mailOptions);
    return true;
  } catch (err) {
    console.error('Admin reservation auto-expire email failed:', err);
    return false;
  }
};

const sendRescheduleRequestEmail = async (email, appointmentData) => {
  const { customerName, date, timeSlot } = appointmentData;
  const formattedDate = new Date(date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Reschedule Request for Your Appointment - Prashant Opticals`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #e65100;">Time Slot Unavailable</h2>
        <p>Hi ${customerName},</p>
        <p>We're looking forward to your visit on <strong>${formattedDate} at ${timeSlot}</strong>.</p>
        <p>Unfortunately, that specific time slot was already booked offline at the clinic. Therefore, we <strong>request you to either prepone or postpone</strong> your scheduled booking.</p>
        <p>Please reply to this email or call us directly at <strong>+91 98765 43210</strong> to quickly reschedule a new available slot that fits your day!</p>
        <p>Thank you for understanding,<br>The Prashant Opticals Team</p>
      </div>
    `,
  };
  try {
    await sendEmail(mailOptions);
    return true;
  } catch (err) {
    console.error('Reschedule email failed:', err);
    return false;
  }
};

const sendAppointmentCompletedEmail = async (email, appointmentData) => {
  const { customerName, date, timeSlot, reason } = appointmentData;
  const formattedDate = new Date(date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Appointment Completed - Prashant Opticals`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #2e7d32;">Appointment Completed Successfully!</h2>
        <p>Hi ${customerName},</p>
        <p>Your <strong>${reason}</strong> appointment scheduled for <strong>${formattedDate} at ${timeSlot}</strong> has been marked as completed by our staff.</p>
        <p>Thank you for visiting Prashant Opticals! If you have any further questions or require additional assistance, don't hesitate to reach out.</p>
        <p>Warm regards,<br>The Prashant Opticals Team</p>
      </div>
    `,
  };
  try {
    await sendEmail(mailOptions);
    return true;
  } catch (err) {
    console.error('Appt completed email failed:', err);
    return false;
  }
};

const sendAppointmentCancelledEmail = async (email, appointmentData) => {
  const { customerName, date, timeSlot, reason, cancellationReason } = appointmentData;
  const formattedDate = new Date(date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const mailOptions = {
    from: RESEND_FROM,
    to: email,
    subject: `Appointment Cancelled - Prashant Opticals`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #c62828;">Appointment Cancelled</h2>
        <p>Hi ${customerName},</p>
        <p>This is a formal notification that your <strong>${reason}</strong> appointment scheduled for <strong>${formattedDate} at ${timeSlot}</strong> has been cancelled.</p>
        ${cancellationReason ? `<p><strong>Cancellation Reason:</strong> ${cancellationReason}</p>` : ''}
        <p>If this was done in error or you wish to schedule a new time, please visit our website or contact us directly.</p>
        <p>Thank you for your understanding,<br>The Prashant Opticals Team</p>
      </div>
    `,
  };
  try {
    await sendEmail(mailOptions);
    return true;
  } catch (err) {
    console.error('Appt cancelled email failed:', err);
    return false;
  }
};


module.exports = {

  generateOTP,
  sendOTPEmail,
  sendOrderConfirmationEmail,
  sendAppointmentConfirmationEmail,
  sendOrderCompletionEmail,
  sendOrderReadyForPickupEmail,
  sendOrderCancelledEmail,
  sendReservationCancelledByUserEmail,
  sendReservationCancelledAdminEmail,
  sendNewAppointmentAdminEmail,
  sendAppointmentCancelledAdminEmail,
  sendAppointmentAutoCancelledAdminEmail,
  sendNewReservationAdminEmail,
  sendReservationAutoExpiredAdminEmail,
  sendRescheduleRequestEmail,
  sendAppointmentCompletedEmail,
  sendAppointmentCancelledEmail,
  verifyEmailTransport,
  getEmailConfigSummary,
};
