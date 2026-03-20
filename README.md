# 🐝 BEEHive — BBBEE Compliance Intelligence Platform

> **Keep your company audit-ready 365 days a year.**
> Aligned with BEEVER (BEE Verification) / SANAS accreditation standards
> and the Amended B-BBEE Codes of Good Practice (DTI, 2015).

---

## What is BEEHive?

BEEHive is a comprehensive, real-time BBBEE compliance management platform
designed for South African companies of all sizes. Instead of scrambling to
prepare for your annual BEEVER/SANAS verification audit, BEEHive keeps every
element, every document, and every department ready **all year round**.

### Key Features
- ✅ **Live BBBEE Scorecard** — All 5 elements scored in real time
- 🤝 **Ownership Module** — Shareholding, voting rights, net value
- 👔 **Management Control** — Demographics, EEA2 tracking
- 🎓 **Skills Development** — SDL levies, WSP/ATR, learnerships
- 🌱 **Enterprise & Supplier Dev** — Procurement register, ED/SD tracking
- 💚 **Socio-Economic Dev** — CSI/NPO tracking
- 📁 **Document Vault** — Upload, track and manage all audit evidence
- ✅ **Complete Audit Checklist** — Every BEEVER verifier question covered
- 👥 **Department Task Manager** — HR, Finance, Procurement all in one place
- 📧 **Email Notifications** — Automated reminders for deadlines
- 🔮 **Score Simulator** — Model level improvements before acting
- 📋 **PDF/Excel Reports** — Audit-ready exports on demand

---

## Project Structure

```
beehive/
├── public/
│   └── index.html          ← Complete frontend (standalone, zero dependencies)
├── server.js               ← Node.js / Express backend API
├── schema.sql              ← PostgreSQL / SQLite database schema
├── package.json            ← NPM dependencies
├── .env.example            ← Environment variables template
├── .gitignore
├── uploads/                ← Document vault storage (auto-created)
└── README.md
```

---

## Quick Start (Frontend Only)

The frontend is 100% self-contained. No server needed to run the UI.

1. Open `public/index.html` in any web browser
2. Log in with any role (credentials pre-filled in demo mode)
3. Explore the full platform

**That's it.** The frontend works completely standalone for demos and prototyping.

---

## Full Setup (With Backend)

### Prerequisites
- Node.js 18+
- npm or yarn
- (Optional) PostgreSQL 14+ for production

### 1. Install Dependencies
```bash
cd beehive
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your SMTP and database credentials
nano .env
```

### 3. Start the Server
```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

### 4. Open Your Browser
```
http://localhost:3000
```

---

## Default Login Credentials (Demo)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@company.co.za | demo1234 |
| HR Manager | hr@company.co.za | demo1234 |
| Finance | finance@company.co.za | demo1234 |
| Executive | ceo@company.co.za | demo1234 |

> ⚠️ Change all passwords before deploying to production!

---

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/auth/login` | User login |
| `GET` | `/api/company` | Get company profile |
| `PUT` | `/api/company` | Update company profile |
| `GET` | `/api/scorecard` | Get full scorecard |
| `PUT` | `/api/scorecard/:element` | Update element score |
| `GET` | `/api/documents` | List documents |
| `POST` | `/api/documents/upload` | Upload document |
| `DELETE` | `/api/documents/:id` | Delete document |
| `GET` | `/api/tasks` | Get tasks (filter by dept/element) |
| `PUT` | `/api/tasks/:id/toggle` | Toggle task complete |
| `POST` | `/api/tasks` | Create new task |
| `GET` | `/api/suppliers` | List supplier register |
| `POST` | `/api/suppliers` | Add supplier |
| `PUT` | `/api/suppliers/:id` | Update supplier |
| `POST` | `/api/email/send` | Send notification email |
| `GET` | `/api/notifications` | List notifications |
| `GET` | `/api/audit-readiness` | Get readiness score |
| `POST` | `/api/reminders/run` | Trigger reminder check |
| `POST` | `/api/reports/generate` | Generate report data |

---

## Email Configuration

BEEHive supports any SMTP provider. Recommended options:

### Gmail (for testing)
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your-16-char-app-password
```
> Generate App Password: Google Account → Security → 2FA → App Passwords

### SendGrid (for production — recommended)
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=SG.your-sendgrid-api-key
```

### Mailgun
```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@yourdomain.mailgun.org
SMTP_PASS=your-mailgun-smtp-password
```

---

## BBBEE Scoring Reference (Generic Scorecard)

| Element | Weighting | Priority Element |
|---------|-----------|-----------------|
| 🤝 Ownership | 25 pts | No |
| 👔 Management Control | 19 pts | No |
| 🎓 Skills Development | 25 pts | **YES** |
| 🌱 Enterprise & Supplier Dev | 44 pts | **YES** |
| 💚 Socio-Economic Dev | 5 pts | No |
| **TOTAL** | **118 pts** | |

### BEE Level Thresholds (Generic)
| Level | Points | Procurement Recognition |
|-------|--------|------------------------|
| 1 | ≥ 100 | 135% |
| 2 | ≥ 85 | 125% |
| 3 | ≥ 75 | 110% |
| 4 | ≥ 65 | 100% |
| 5 | ≥ 55 | 80% |
| 6 | ≥ 45 | 60% |
| 7 | ≥ 40 | 50% |
| 8 | ≥ 0 | 10% |
| Non-Compliant | < 40 | 0% |

> ⚠️ **Priority Elements**: Scoring below 40% on Skills Development OR ESD
> results in automatic level discounting (certificate drops one level).

---

## Production Deployment

### Option 1: Simple VPS (Ubuntu/CentOS)
```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt install nodejs

# Clone/copy files
git clone https://github.com/yourco/beehive.git
cd beehive && npm install

# Use PM2 for process management
npm install -g pm2
pm2 start server.js --name beehive
pm2 save && pm2 startup

# Nginx reverse proxy
sudo apt install nginx
# Point nginx to localhost:3000
```

### Option 2: Heroku / Railway
```bash
# Add Procfile
echo "web: node server.js" > Procfile
git push heroku main
# Set env vars via dashboard
```

### Option 3: Docker
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

---

## Extending BEEHive

### Add Real Database (Replace In-Memory)
1. Install: `npm install pg` (PostgreSQL) or `npm install better-sqlite3`
2. Run `schema.sql` on your database
3. Replace `db` object references in `server.js` with actual DB queries

### Add Authentication (JWT)
```bash
npm install jsonwebtoken bcryptjs
```
Update `/api/auth/login` to return JWT tokens and add middleware.

### Add PDF Generation
```bash
npm install puppeteer   # Headless Chrome PDFs
# or
npm install pdfkit      # Programmatic PDFs
```

### Add Excel Export
```bash
npm install exceljs
```

### Sector Codes Support
The codebase can be extended for sector-specific codes (Agri, Construction,
Forestry, ICT, Tourism, Chartered Accountancy, etc.) by adding sector
scorecard configurations to the `scorecard` module.

---

## Legal & Compliance Notes

- Aligned with the **B-BBEE Amendment Act, No. 46 of 2013**
- Based on the **Amended Codes of Good Practice (Government Gazette 36928, 2013)**
- Supports **Generic (Large)**, **QSE** and **EME** scorecard categories
- Verification agency integration designed for **BEEVER** and other **SANAS-accredited** agencies
- This software is a compliance management tool. Final BEE ratings must be
  issued by an accredited verification agency.

---

## Support & Customisation

For custom sector codes, white-labelling, SaaS hosting, or feature additions:

📧 contact@yourcompany.co.za
🌐 www.yourcompany.co.za

---

## License

MIT License — Free to use, modify and distribute.
See LICENSE file for details.

---

*🐝 BEEHive — Because audit readiness shouldn't be a once-a-year panic.*
