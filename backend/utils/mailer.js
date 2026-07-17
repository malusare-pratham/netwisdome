const nodemailer = require('nodemailer');

const hasSmtpConfig = Boolean(
  process.env.SMTP_HOST &&
  process.env.SMTP_PORT &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASS
);

let transporter = null;
if (hasSmtpConfig) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

const formatDate = (value) => {
  if (!value) return 'N/A';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return 'N/A';
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

const buildText = (name, assignment) => {
  const studentName = name || 'Student';
  return [
    `Hello ${studentName},`,
    '',
    'A new assignment has been published for your batch.',
    '',
    `Title: ${assignment.title || 'N/A'}`,
    `Type: ${(assignment.type || 'N/A').toUpperCase()}`,
    `Start Date: ${formatDate(assignment.startDate)}`,
    `Last Date: ${formatDate(assignment.lastDate)}`,
    `Total Marks: ${Number(assignment.totalMarks) || 0}`,
    '',
    'Please complete it before the due date.',
    '',
    'Regards,',
    'Netwisdome Team'
  ].join('\n');
};

const sendAssignmentPublishedEmails = async (students = [], assignment = {}) => {
  const recipients = students.filter((s) => s?.email).map((s) => ({
    name: s.name,
    email: s.email
  }));

  if (!recipients.length) {
    return {
      enabled: hasSmtpConfig,
      totalRecipients: 0,
      sent: 0,
      failed: 0,
      failures: []
    };
  }

  if (!transporter) {
    return {
      enabled: false,
      totalRecipients: recipients.length,
      sent: 0,
      failed: recipients.length,
      failures: recipients.map((r) => ({ email: r.email, reason: 'SMTP config missing' }))
    };
  }

  const from = process.env.MAIL_FROM || process.env.SMTP_USER;
  const subject = `New Assignment Published: ${assignment.title || 'Assignment'}`;

  const results = await Promise.allSettled(
    recipients.map((recipient) => {
      return transporter.sendMail({
        from,
        to: recipient.email,
        subject,
        text: buildText(recipient.name, assignment)
      });
    })
  );

  const failures = [];
  let sent = 0;

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      sent += 1;
    } else {
      failures.push({
        email: recipients[index].email,
        reason: result.reason?.message || 'Failed to send'
      });
    }
  });

  return {
    enabled: true,
    totalRecipients: recipients.length,
    sent,
    failed: failures.length,
    failures
  };
};

module.exports = { sendAssignmentPublishedEmails };
