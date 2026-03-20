/**
 * BEEHive v2.0 — Full Email Notification Engine
 * See comments below for full feature list
 */
require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const multer     = require('multer');
const nodemailer = require('nodemailer');
const path       = require('path');
const fs         = require('fs');
let cron; try { cron = require('node-cron'); } catch(e) { cron = null; }

const app  = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.static(path.join(__dirname, 'public')));

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename:    (req, file, cb) => cb(null, Date.now() + '_' + file.originalname.replace(/[^a-zA-Z0-9._-]/g,'_'))
});
const upload = multer({ storage, limits: { fileSize: 10*1024*1024 } });

// ─── Data Persistence ─────────────────────────────────────────
const DATA_FILE = path.join(__dirname, 'data.json');
const defaults = {
  company: { name:'Your Company (Pty) Ltd', registration:'', turnover:0, fyEnd:'', seta:'', verifier:'BEEVER', auditDate:'2026-05-01', champion:{ name:'BBBEE Admin', email: process.env.ADMIN_EMAIL||'admin@company.co.za' }, currentLevel:3, totalScore:71.4 },
  users: [
    { id:1, name:'BBBEE Admin',     email:'admin@company.co.za',   password:'demo1234', role:'admin',   dept:'Administration' },
    { id:2, name:'HR Manager',      email:'hr@company.co.za',       password:'demo1234', role:'hr',      dept:'Human Resources' },
    { id:3, name:'Finance Manager', email:'finance@company.co.za',  password:'demo1234', role:'finance', dept:'Finance' },
    { id:4, name:'Chief Executive', email:'ceo@company.co.za',      password:'demo1234', role:'exec',    dept:'Executive' }
  ],
  emailSettings: {
    smtpHost: process.env.SMTP_HOST||'smtp.gmail.com',
    smtpPort: process.env.SMTP_PORT||'587',
    smtpUser: process.env.SMTP_USER||'',
    smtpPass: process.env.SMTP_PASS||'',
    smtpFrom: process.env.SMTP_FROM||'',
    recipients: { admin:[], hr:[], finance:[], procurement:[], legal:[], executive:[], all:[] },
    enabled: { auditCountdown:true, missingDocuments:true, supplierExpiry:true, weeklyScore:true, sdlReminder:true, wspAtrDeadline:true, eea2Reminder:true, esdBelowThreshold:true, taskOverdue:true, documentUploaded:true, newEmployee:true, fraudDetected:true, levelChange:true, certExpiring:true, monthlyDigest:true }
  },
  notificationLog: [],
  lastLevel: 3
};

function loadData() {
  try { if (fs.existsSync(DATA_FILE)) return { ...defaults, ...JSON.parse(fs.readFileSync(DATA_FILE,'utf8')) }; }
  catch(e) { console.error('Load error:', e.message); }
  return JSON.parse(JSON.stringify(defaults));
}
function saveData(d) { try { fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2)); } catch(e) { console.error('Save error:', e.message); } }
let db = loadData();

// ─── Email Engine ─────────────────────────────────────────────
function getTransporter() {
  const u = process.env.SMTP_USER || '';
  const p = process.env.SMTP_PASS || '';
  if (!u || !p) { console.log('[EMAIL] No credentials in .env'); return null; }
  console.log('[EMAIL] Connecting: smtp.gmail.com:587 user=' + u + ' pass_length=' + p.length);
  return require('nodemailer').createTransport({
    host:   'smtp.gmail.com',
    port:   587,
    secure: false,
    auth:   { user: u, pass: p },
    tls:    { rejectUnauthorized: false }
  });
}

function buildHTML({ title, subtitle, body, sections, ctaText, ctaUrl, urgency='normal' }) {
  const C = { normal:['#064E3B','#F59E0B','📋 NOTIFICATION'], warn:['#92400E','#F59E0B','⚠️ ACTION REQUIRED'], danger:['#991B1B','#EF4444','🚨 URGENT'], success:['#064E3B','#10B981','✅ COMPLETE'], info:['#1E3A5F','#3B82F6','📋 NOTIFICATION'] }[urgency]||['#064E3B','#F59E0B','📋'];
  const sHTML = (sections||[]).map(s=>`<tr><td style="padding:0 0 14px"><div style="background:${s.bg||'#f9f7f2'};border-left:4px solid ${C[1]};border-radius:0 8px 8px 0;padding:14px 16px"><div style="font-size:13px;font-weight:700;color:#1C1917;margin-bottom:6px">${s.title}</div><div style="font-size:13px;color:#57534E;line-height:1.7;white-space:pre-line">${s.body}</div></div></td></tr>`).join('');
  const ctaHTML = ctaText ? `<tr><td style="padding:8px 0 20px;text-align:center"><a href="${ctaUrl||'#'}" style="display:inline-block;background:${C[0]};color:white;text-decoration:none;padding:12px 32px;border-radius:8px;font-size:14px;font-weight:700">${ctaText}</a></td></tr>` : '';
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,sans-serif">
<table cellpadding="0" cellspacing="0" width="100%" style="padding:32px 0"><tr><td align="center">
<table cellpadding="0" cellspacing="0" width="600">
<tr><td style="background:${C[0]};border-radius:12px 12px 0 0;padding:28px 32px">
  <table width="100%"><tr>
    <td><div style="font-size:26px;font-weight:800;color:#F59E0B">🐝 BEEHive</div><div style="font-size:11px;color:rgba(255,255,255,0.6)">BBBEE Compliance Intelligence Platform</div></td>
    <td align="right"><span style="background:rgba(0,0,0,0.3);color:white;font-size:10px;font-weight:700;padding:4px 12px;border-radius:20px">${C[2]}</span></td>
  </tr><tr><td colspan="2" style="padding-top:16px">
    <div style="font-size:20px;font-weight:800;color:white">${title}</div>
    ${subtitle?`<div style="font-size:13px;color:rgba(255,255,255,0.7);margin-top:5px">${subtitle}</div>`:''}
  </td></tr></table>
</td></tr>
<tr><td style="background:white;padding:28px 32px">
  ${body?`<p style="font-size:14px;color:#374151;line-height:1.8;margin:0 0 20px">${body}</p>`:''}
  <table width="100%">${sHTML}${ctaHTML}</table>
</td></tr>
<tr><td style="background:#f9f7f2;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;padding:14px 32px">
  <div style="font-size:11px;color:#A8A29E">${db.company.name} &nbsp;·&nbsp; BEEHive BBBEE Platform &nbsp;·&nbsp; ${new Date().toLocaleDateString('en-ZA')}</div>
</td></tr>
</table></td></tr></table></body></html>`;
}

async function sendEmail({ to, subject, html, logTitle, type }) {
  const t = getTransporter();
  const entry = { id:Date.now(), type:type||'info', title:logTitle||subject, to, date:new Date().toISOString() };
  if (!t) {
    console.log(`[EMAIL SKIPPED — no SMTP] ${logTitle||subject}`);
    db.notificationLog.unshift({ ...entry, status:'skipped_no_smtp' });
    if (db.notificationLog.length>200) db.notificationLog = db.notificationLog.slice(0,200);
    saveData(db);
    return { success:false, reason:'no_smtp' };
  }
  const from = `"BEEHive — ${db.company.name}" <${db.emailSettings.smtpFrom||db.emailSettings.smtpUser||process.env.SMTP_FROM}>`;
  try {
    await t.sendMail({ from, to: Array.isArray(to)?to.join(', '):to, subject, html, text:subject });
    db.notificationLog.unshift({ ...entry, status:'sent' });
    if (db.notificationLog.length>200) db.notificationLog = db.notificationLog.slice(0,200);
    saveData(db);
    console.log(`[EMAIL SENT] ${logTitle||subject} → ${Array.isArray(to)?to.join(','):to}`);
    return { success:true };
  } catch(err) {
    console.error(`[EMAIL FAILED] ${err.message}`);
    db.notificationLog.unshift({ ...entry, status:'failed', error:err.message });
    saveData(db);
    return { success:false, error:err.message };
  }
}

// ─── Notification Templates ───────────────────────────────────
const notif = {
  auditCountdown: async (days) => {
    if (!db.emailSettings.enabled.auditCountdown) return;
    const to = [...(db.emailSettings.recipients.all||[]),...(db.emailSettings.recipients.admin||[]),...(db.emailSettings.recipients.executive||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    const u = days<=7?'danger':days<=14?'warn':'normal';
    return sendEmail({ to, logTitle:`Audit Countdown (${days} days)`, type:u, subject:`🗓️ ${days} Days to BEEVER Audit — ${db.company.name}`,
      html: buildHTML({ urgency:u, title:`🗓️ ${days} Day${days===1?'':'s'} Until Your BEEVER Audit`, subtitle:`Audit Date: ${db.company.auditDate}`,
        body:`Your B-BBEE verification audit is in <strong>${days} day${days===1?'':'s'}</strong>. Act now on outstanding items.`,
        sections:[
          { title:'Current BEE Status', body:`Level: ${db.company.currentLevel} · Score: ${db.company.totalScore}/118\nVerifier: ${db.company.verifier} · Audit: ${db.company.auditDate}`, bg:'#f0fdf4' },
          { title:'Action Required', body:`• Check Audit Checklist for outstanding items\n• Upload missing documents to Document Vault\n• Complete all departmental tasks\n• Run AI Audit Bundle Builder to verify readiness`, bg:days<=7?'#FEF2F2':'#FFFBEB' }
        ], ctaText:'Open BEEHive →', ctaUrl:process.env.APP_URL||'http://localhost:3000' }) });
  },

  missingDocuments: async (docs) => {
    if (!db.emailSettings.enabled.missingDocuments || !docs?.length) return;
    const to = [...(db.emailSettings.recipients.admin||[]),...(db.emailSettings.recipients.hr||[]),...(db.emailSettings.recipients.finance||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    return sendEmail({ to, type:'danger', logTitle:`Missing Documents (${docs.length})`, subject:`🚨 ${docs.length} Missing BBBEE Documents — ${db.company.name}`,
      html: buildHTML({ urgency:'danger', title:`📁 ${docs.length} Document${docs.length>1?'s':''} Missing from Vault`,
        body:`These documents are required for your BEEVER verification. Please upload them immediately.`,
        sections:[
          { title:'Missing / Expired Documents', body: docs.map(d=>`• ${d.name} (${d.element}) — ${d.status==='expired'?'⚠️ EXPIRED':'✗ Missing'}`).join('\n'), bg:'#FEF2F2' },
          { title:'How to Upload', body:'Log in → Document Vault → Click the Upload button on each missing document', bg:'#FFFBEB' }
        ], ctaText:'Open Document Vault →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#documents' }) });
  },

  supplierExpiry: async (sup, days) => {
    if (!db.emailSettings.enabled.supplierExpiry) return;
    const to = [...(db.emailSettings.recipients.procurement||[]),...(db.emailSettings.recipients.admin||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    return sendEmail({ to, type:days<=14?'danger':'warn', logTitle:`Supplier Cert Expiry: ${sup.name}`, subject:`⚠️ BEE Cert Expiring: ${sup.name} — ${days} Days`,
      html: buildHTML({ urgency:days<=14?'danger':'warn', title:`📜 Supplier BEE Certificate Expiring in ${days} Days`, subtitle:`${sup.name}`,
        body:`The BEE certificate for <strong>${sup.name}</strong> expires in <strong>${days} days</strong>. Obtain the updated certificate before it affects your ESD score.`,
        sections:[
          { title:'Supplier Details', body:`Name: ${sup.name}\nBEE Level: ${sup.level||'?'} · Type: ${sup.type||'?'}\nAnnual Spend: R${Number(sup.spend||0).toLocaleString()}\nExpiry: ${sup.expiry||sup.certExpiry||'?'}`, bg:'#FFFBEB' },
          { title:'Action Required', body:`1. Contact ${sup.name}\n2. Request updated SANAS-accredited BEE certificate\n3. Upload to BEEHive → Supplier Register`, bg:'#FEF2F2' }
        ], ctaText:'Open Supplier Register →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#suppliers' }) });
  },

  weeklyScore: async (scores) => {
    if (!db.emailSettings.enabled.weeklyScore) return;
    const to = [...(db.emailSettings.recipients.executive||[]),...(db.emailSettings.recipients.admin||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    return sendEmail({ to, type:'info', logTitle:'Weekly Score Update', subject:`📊 Weekly BBBEE Update — Level ${db.company.currentLevel} — ${db.company.name}`,
      html: buildHTML({ urgency:'info', title:`📊 Weekly BBBEE Compliance Update`, subtitle:new Date().toLocaleDateString('en-ZA',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),
        body:'Here is your weekly B-BBEE compliance summary.',
        sections:[
          { title:'Current Scorecard', body:`🏆 BEE Level: ${db.company.currentLevel}\n📊 Score: ${db.company.totalScore}/118 pts\n\n🤝 Ownership:      ${scores?.own||'20.0'}/25 pts\n👔 Management:     ${scores?.mgmt||'12.0'}/19 pts\n🎓 Skills Dev:     ${scores?.skills||'14.5'}/25 pts ⭐\n🌱 ESD:            ${scores?.esd||'21.0'}/44 pts ⭐\n💚 SED:            ${scores?.sed||'3.9'}/5 pts`, bg:'#f0fdf4' },
          { title:'This Week — Actions', body:'• Check Audit Checklist\n• Review AI BEE Improvement Tips\n• Upload pending documents\n• Run AI Fraud Detection scan', bg:'#FFFBEB' }
        ], ctaText:'Open Dashboard →', ctaUrl:process.env.APP_URL||'http://localhost:3000' }) });
  },

  sdlReminder: async () => {
    if (!db.emailSettings.enabled.sdlReminder) return;
    const to = [...(db.emailSettings.recipients.finance||[]),...(db.emailSettings.recipients.admin||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    const month = new Date().toLocaleDateString('en-ZA',{month:'long',year:'numeric'});
    return sendEmail({ to, type:'warn', logTitle:'SDL Monthly Reminder', subject:`📊 SDL Levy Statement Required — ${month} — ${db.company.name}`,
      html: buildHTML({ urgency:'warn', title:`💰 Monthly SDL Levy Statement Required`, subtitle:`Skills Development Levy — ${month}`,
        body:`Please download and upload the SDL Levy statement for <strong>${month}</strong> from SARS eFiling.`,
        sections:[
          { title:'How to Get Your SDL Statement', body:'1. Go to: www.efiling.sars.gov.za\n2. Navigate to: My Profile → SDL Account\n3. Download EMP201 or SDL payment history\n4. Upload to BEEHive: Document Vault → Skills Development', bg:'#FFFBEB' },
          { title:'Why It Matters', body:'SDL spend proves your 6% payroll training target. Missing statements can lower your Skills score and risk level discounting.', bg:'#f0fdf4' }
        ], ctaText:'Upload SDL Statement →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#documents' }) });
  },

  esdBelowThreshold: async (score, max) => {
    if (!db.emailSettings.enabled.esdBelowThreshold) return;
    const to = [...(db.emailSettings.recipients.executive||[]),...(db.emailSettings.recipients.finance||[]),...(db.emailSettings.recipients.admin||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    const pct = ((score/max)*100).toFixed(1);
    return sendEmail({ to, type:'danger', logTitle:'ESD Below Priority Threshold', subject:`🚨 URGENT: ESD Below 40% — Level Discounting Risk — ${db.company.name}`,
      html: buildHTML({ urgency:'danger', title:`🚨 ESD Priority Element Below 40% Threshold`, subtitle:'Automatic Level Discounting Will Apply',
        body:`Your ESD score is <strong>${score.toFixed(1)}/${max} pts (${pct}%)</strong> — below the 40% threshold. Your BEE level will be discounted by ONE level at audit unless corrected.`,
        sections:[
          { title:'ESD Score Status', body:`Score: ${score.toFixed(1)}/${max} pts (${pct}%)\nMinimum required: 40% (${(max*0.4).toFixed(1)} pts)\nShortfall: ${Math.max(0,max*0.4-score).toFixed(1)} pts needed`, bg:'#FEF2F2' },
          { title:'Immediate Actions', body:'1. Increase Enterprise Development to 1% of NPAT\n2. Increase Supplier Development to 2% of NPAT\n3. Increase procurement from BEE suppliers to 80%\n4. Prioritise 51%+ Black-owned suppliers (30% target)\n5. Use AI Procurement Analyzer for recommendations', bg:'#FFFBEB' }
        ], ctaText:'Open AI Procurement Analyzer →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#ai-procurement' }) });
  },

  taskOverdue: async (tasks) => {
    if (!db.emailSettings.enabled.taskOverdue || !tasks?.length) return;
    const to = [...(db.emailSettings.recipients.admin||[]),...(db.emailSettings.recipients.executive||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    return sendEmail({ to, type:'danger', logTitle:`Task Overdue Alert (${tasks.length})`, subject:`⏰ ${tasks.length} Overdue BBBEE Tasks — ${db.company.name}`,
      html: buildHTML({ urgency:'danger', title:`⏰ ${tasks.length} Compliance Task${tasks.length>1?'s':''} Overdue`,
        body:'These BBBEE compliance tasks are overdue and must be completed before your audit.',
        sections:[
          { title:'Overdue Tasks', body:tasks.map(t=>`• [${t.dept||t.department||'?'}] ${t.name} — Due: ${t.dueDate||'Overdue'}`).join('\n'), bg:'#FEF2F2' },
          { title:'Action', body:'Log in to BEEHive → Department Tasks to complete each overdue item.', bg:'#FFFBEB' }
        ], ctaText:'Open Department Tasks →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#team' }) });
  },

  documentUploaded: async (doc, by) => {
    if (!db.emailSettings.enabled.documentUploaded) return;
    const to = [...(db.emailSettings.recipients.admin||[])].filter(Boolean);
    if (!to.length) return { success:true, reason:'no_recipients' };
    return sendEmail({ to, type:'success', logTitle:`Document Uploaded: ${doc.name}`, subject:`✅ Document Uploaded: ${doc.name} — ${db.company.name}`,
      html: buildHTML({ urgency:'success', title:'📎 Document Uploaded to Vault', subtitle:`${doc.name}`,
        body:'A new document has been uploaded to the BEEHive Document Vault.',
        sections:[{ title:'Document Details', body:`Name: ${doc.name}\nElement: ${doc.element||'—'}\nSize: ${doc.size||'—'}\nUploaded by: ${by||'System'}\nDate: ${new Date().toLocaleDateString('en-ZA')}`, bg:'#f0fdf4' }],
        ctaText:'View in Vault →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#documents' }) });
  },

  newEmployee: async (emp) => {
    if (!db.emailSettings.enabled.newEmployee) return;
    const to = [...(db.emailSettings.recipients.hr||[]),...(db.emailSettings.recipients.admin||[])].filter(Boolean);
    if (!to.length) return;
    return sendEmail({ to, type:'success', logTitle:`New Employee: ${emp.firstname} ${emp.lastname}`, subject:`👤 New Employee Added — ${db.company.name}`,
      html: buildHTML({ urgency:'success', title:'👤 New Employee Added to Register', subtitle:`${emp.firstname} ${emp.lastname}`,
        body:'A new employee has been added. Your Management Control and Skills Development calculations will auto-update.',
        sections:[{ title:'Employee Details', body:`Name: ${emp.firstname} ${emp.lastname}\nTitle: ${emp.jobtitle||'—'} · Dept: ${emp.dept||'—'}\nRace: ${emp.race||'—'} · Gender: ${emp.gender||'—'}\nLevel: ${emp.mgtlevel||'—'}`, bg:'#f0fdf4' }],
        ctaText:'View Employee Register →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#employees' }) });
  },

  fraudDetected: async (findings) => {
    if (!db.emailSettings.enabled.fraudDetected) return;
    const to = [...(db.emailSettings.recipients.executive||[]),...(db.emailSettings.recipients.admin||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    return sendEmail({ to, type:'danger', logTitle:'AI Fraud Risk Alert', subject:`🚨 URGENT: AI Fraud Risk Detected — ${db.company.name}`,
      html: buildHTML({ urgency:'danger', title:'🚨 AI Fraud Risk Detected', subtitle:'High-risk indicators require immediate review',
        body:'The BEEHive AI Fraud Detection Engine has found high-risk indicators. Review immediately with your compliance team.',
        sections:[
          { title:'Risk Findings', body:'• '+(findings?.slice(0,5).join('\n• ')||'Multiple high-risk indicators detected'), bg:'#FEF2F2' },
          { title:'Actions Required', body:'1. Review full report in BEEHive → AI Fraud Detection\n2. Escalate to your BBBEE legal advisor\n3. Obtain written confirmation from flagged suppliers\n4. Document all remediation steps', bg:'#FFFBEB' }
        ], ctaText:'View Fraud Report →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#ai-fraud' }) });
  },

  levelChange: async (oldLvl, newLvl) => {
    if (!db.emailSettings.enabled.levelChange) return;
    const improved = newLvl < oldLvl;
    const to = [...(db.emailSettings.recipients.executive||[]),...(db.emailSettings.recipients.admin||[]),...(db.emailSettings.recipients.all||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    return sendEmail({ to, type:improved?'success':'warn', logTitle:`BEE Level Change: ${oldLvl}→${newLvl}`, subject:`${improved?'🎉':'⚠️'} BEE Level ${improved?'Improved':'Changed'}: ${oldLvl}→${newLvl} — ${db.company.name}`,
      html: buildHTML({ urgency:improved?'success':'warn', title:`🏆 BEE Level ${improved?'Improved':'Changed'}: Level ${oldLvl} → Level ${newLvl}`,
        body: improved ? `Congratulations! Your BEE Level has improved from Level ${oldLvl} to Level ${newLvl}. Keep up the great work!`
                       : `Your BEE Level changed from Level ${oldLvl} to Level ${newLvl}. Review the scorecard for areas to improve.`,
        sections:[{ title:'What This Means', body:improved?`Higher procurement recognition value\nBetter tender competitiveness\nImproved B-BBEE transformation profile`:`Review ESD priority element scores\nCheck for level discounting triggers\nUse AI Improvement Tips for guidance`, bg:improved?'#f0fdf4':'#FFFBEB' }],
        ctaText:'View Scorecard →', ctaUrl:(process.env.APP_URL||'http://localhost:3000')+'#scorecard' }) });
  },

  monthlyDigest: async () => {
    if (!db.emailSettings.enabled.monthlyDigest) return;
    const to = [...(db.emailSettings.recipients.all||[]),...(db.emailSettings.recipients.admin||[]),...(db.emailSettings.recipients.executive||[])].filter(Boolean);
    if (!to.length) to.push(db.company.champion.email);
    const month = new Date().toLocaleDateString('en-ZA',{month:'long',year:'numeric'});
    const days = Math.ceil((new Date(db.company.auditDate)-new Date())/86400000);
    return sendEmail({ to, type:'info', logTitle:`Monthly Digest — ${month}`, subject:`📋 Monthly BBBEE Digest — ${month} — ${db.company.name}`,
      html: buildHTML({ urgency:'info', title:`📋 Monthly BBBEE Compliance Digest`, subtitle:`${month} · Level ${db.company.currentLevel} · ${days} days to audit`,
        body:'Your monthly B-BBEE compliance summary. Review key metrics and take action on outstanding items.',
        sections:[
          { title:'Scorecard', body:`🏆 Level: ${db.company.currentLevel} · Score: ${db.company.totalScore}/118 pts\n📅 Audit: ${db.company.auditDate} (${days} days)`, bg:'#f0fdf4' },
          { title:'Monthly Checklist', body:'□ Upload SDL levy statements\n□ Check supplier BEE certificates\n□ Update employee register\n□ Review ESD spend vs NPAT\n□ Check WSP/ATR training records\n□ Run AI Fraud Detection scan\n□ Review Document Vault expiry', bg:'#FFFBEB' }
        ], ctaText:'Open BEEHive →', ctaUrl:process.env.APP_URL||'http://localhost:3000' }) });
  }
};

// ─── Scheduled Jobs ───────────────────────────────────────────
function setupCron() {
  if (!cron) { console.log('⚠️  node-cron not installed — run: npm install node-cron'); return; }
  cron.schedule('0 7 * * *',  async () => { const d=Math.ceil((new Date(db.company.auditDate)-new Date())/86400000); if([60,30,14,7,3,1].includes(d)) await notif.auditCountdown(d); });
  cron.schedule('0 7 * * 1',  async () => await notif.weeklyScore(null));
  cron.schedule('0 8 18 * *', async () => await notif.sdlReminder());
  cron.schedule('0 8 1 * *',  async () => await notif.monthlyDigest());
  cron.schedule('0 8 10 1 *', async () => await notif.eea2Reminder?.());
  console.log('✅ Scheduled jobs active');
}

// ─── Routes ───────────────────────────────────────────────────

// Raw SMTP connection test — verifies credentials directly
app.get('/api/smtp-verify', async (req,res) => {
  const host = process.env.SMTP_HOST || '';
  const port = parseInt(process.env.SMTP_PORT || '587');
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';

  if (!user || !pass) {
    return res.json({ ok:false, error:'No credentials in .env file' });
  }

  const transporter = require('nodemailer').createTransport({
    host, port,
    secure: port === 465,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
  });

  try {
    await transporter.verify();
    res.json({ ok:true, message:'SMTP connection successful! Ready to send emails.', host, port, user });
  } catch(err) {
    res.json({ ok:false, error: err.message, code: err.code, host, port, user, pass_length: pass.length });
  }
});

app.get("/api/debug-smtp", (req,res) => { res.json({ env_host: process.env.SMTP_HOST||"NOT SET", env_port: process.env.SMTP_PORT||"NOT SET", env_user: process.env.SMTP_USER||"NOT SET", env_pass_length: (process.env.SMTP_PASS||"").length, env_pass_set: !!(process.env.SMTP_PASS), db_user: db.emailSettings.smtpUser||"NOT SET", db_pass_set: !!(db.emailSettings.smtpPass) }); });
app.get('/api/health', (req,res) => res.json({ status:'ok', app:'BEEHive', version:'2.0', smtp:!!(db.emailSettings.smtpUser||process.env.SMTP_USER), cron:!!cron, company:db.company.name }));

app.post('/api/auth/login', (req,res) => {
  const u = db.users.find(u=>u.email===req.body.email && u.password===req.body.password);
  if (!u) return res.status(401).json({ error:'Invalid credentials' });
  const { password:_, ...safe } = u;
  res.json({ user:safe, company:db.company });
});

app.get('/api/company',     (req,res) => res.json(db.company));
app.put('/api/company',     (req,res) => { Object.assign(db.company,req.body); saveData(db); res.json(db.company); });

app.get('/api/email/settings', (req,res) => {
  const safe = { ...db.emailSettings, smtpPass: db.emailSettings.smtpPass?'••••••••':'' };
  res.json(safe);
});
app.put('/api/email/settings', (req,res) => {
  const { recipients, enabled, smtpPass, ...rest } = req.body;
  if (smtpPass && smtpPass !== '••••••••') db.emailSettings.smtpPass = smtpPass;
  if (recipients) Object.assign(db.emailSettings.recipients, recipients);
  if (enabled)    Object.assign(db.emailSettings.enabled, enabled);
  Object.assign(db.emailSettings, rest);
  saveData(db);
  res.json({ success:true });
});

app.post('/api/email/test', async (req,res) => {
  const { testEmail } = req.body;
  if (!testEmail) return res.status(400).json({ error:'Test email required' });
  const html = buildHTML({ urgency:'success', title:'✅ BEEHive Email Test', subtitle:'SMTP is configured correctly!',
    body:'This is a test email from BEEHive. Your email notification system is working.',
    sections:[{ title:'Config', body:`SMTP: ${db.emailSettings.smtpHost||process.env.SMTP_HOST||'—'}\nSent: ${new Date().toLocaleString('en-ZA')}`, bg:'#f0fdf4' }],
    ctaText:'Open BEEHive →', ctaUrl:process.env.APP_URL||'http://localhost:3000' });
  const r = await sendEmail({ to:testEmail, html, subject:`🧪 BEEHive Email Test — ${db.company.name}`, logTitle:'SMTP Test', type:'success' });
  if (r.success) res.json({ success:true, message:`Test email sent to ${testEmail}` });
  else if (r.reason==='no_smtp') res.status(500).json({ error:'SMTP not configured. Add SMTP credentials in Settings → Email Notifications or in your .env file.' });
  else res.status(500).json({ error:r.error||'Email failed' });
});

app.post('/api/email/send', async (req,res) => {
  const { to, subject, body:bodyText, urgency, sections } = req.body;
  if (!to) return res.status(400).json({ error:'Recipient required' });
  const html = buildHTML({ title:subject||'BBBEE Notification', urgency:urgency||'normal', body:bodyText, sections:sections||[], ctaText:'Open BEEHive →', ctaUrl:process.env.APP_URL||'http://localhost:3000' });
  const r = await sendEmail({ to, html, subject, logTitle:subject, type:urgency||'info' });
  if (r.success) res.json({ success:true });
  else res.status(500).json({ error:r.error||'Email failed', reason:r.reason });
});

app.post('/api/notifications/trigger', async (req,res) => {
  const { type, data } = req.body;
  try {
    let r;
    switch(type) {
      case 'auditCountdown':    r = await notif.auditCountdown(data?.daysLeft||30); break;
      case 'missingDocuments':  r = await notif.missingDocuments(data?.docs||[]); break;
      case 'supplierExpiry':    r = await notif.supplierExpiry(data?.supplier||{},data?.daysLeft||30); break;
      case 'weeklyScore':       r = await notif.weeklyScore(data?.scores); break;
      case 'sdlReminder':       r = await notif.sdlReminder(); break;
      case 'esdBelowThreshold': r = await notif.esdBelowThreshold(data?.score||17,44); break;
      case 'taskOverdue':       r = await notif.taskOverdue(data?.tasks||[]); break;
      case 'documentUploaded':  r = await notif.documentUploaded(data?.doc||{},data?.by); break;
      case 'newEmployee':       r = await notif.newEmployee(data?.employee||{}); break;
      case 'fraudDetected':     r = await notif.fraudDetected(data?.findings||[]); break;
      case 'levelChange':       r = await notif.levelChange(data?.oldLevel||4,data?.newLevel||3); break;
      case 'monthlyDigest':     r = await notif.monthlyDigest(); break;
      default: return res.status(400).json({ error:'Unknown type: '+type });
    }
    res.json({ success:true, type, result:r });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

app.post('/api/reminders/run', async (req,res) => {
  const results = [];
  const days = Math.ceil((new Date(db.company.auditDate)-new Date())/86400000);
  if ([60,30,14,7,3,1].includes(days)) { const r=await notif.auditCountdown(days); results.push({type:'auditCountdown',days,...r}); }
  if (req.body.missingDocs?.length)    { const r=await notif.missingDocuments(req.body.missingDocs); results.push({type:'missingDocuments',...r}); }
  if (req.body.suppliers) for (const s of req.body.suppliers) { const d=Math.ceil((new Date(s.expiry||s.certExpiry)-new Date())/86400000); if([60,30,14,7].includes(d)){ const r=await notif.supplierExpiry(s,d); results.push({type:'supplierExpiry',supplier:s.name,...r}); } }
  if (req.body.tasks?.length) { const ov=req.body.tasks.filter(t=>t.status!=='complete'&&t.dueDate&&new Date(t.dueDate)<new Date()); if(ov.length){const r=await notif.taskOverdue(ov);results.push({type:'taskOverdue',count:ov.length,...r});} }
  if (req.body.esdScore!==undefined && (req.body.esdScore/44)*100<40) { const r=await notif.esdBelowThreshold(req.body.esdScore,44); results.push({type:'esdBelowThreshold',...r}); }
  if (req.body.currentLevel && req.body.currentLevel!==db.lastLevel) { const r=await notif.levelChange(db.lastLevel,req.body.currentLevel); db.lastLevel=req.body.currentLevel; db.company.currentLevel=req.body.currentLevel; saveData(db); results.push({type:'levelChange',...r}); }
  res.json({ triggered:results.length, results });
});

app.get('/api/notifications/log', (req,res) => res.json({ log:db.notificationLog.slice(0,50), total:db.notificationLog.length }));
app.delete('/api/notifications/log', (req,res) => { db.notificationLog=[]; saveData(db); res.json({success:true}); });

app.post('/api/documents/upload', upload.single('file'), async (req,res) => {
  if (!req.file) return res.status(400).json({ error:'No file' });
  const doc = { id:Date.now(), name:req.body.name||req.file.originalname, element:req.body.element||'all', type:req.body.docType||'other', status:'uploaded', uploadDate:new Date().toISOString().split('T')[0], size:(req.file.size/1024).toFixed(0)+' KB', filename:req.file.filename };
  await notif.documentUploaded(doc, req.body.uploadedBy);
  res.json({ success:true, document:doc });
});

app.get('*', (req,res) => res.sendFile(path.join(__dirname,'public','index.html')));

app.listen(PORT, () => {
  console.log(`\n  🐝 BEEHive v2.0 — http://localhost:${PORT}`);
  console.log(`  📧 SMTP: ${!!(db.emailSettings.smtpUser||process.env.SMTP_USER)?'✅ Configured':'⚠️  Not configured (add to .env)'}`);
  console.log(`  ⏰ Cron: ${cron?'✅ Active':'⚠️  npm install node-cron'}\n`);
  setupCron();
});
module.exports = app;
