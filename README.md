# OfferTrust — Transparent & Verified Recruitment Offer Portal

**"Every Offer Deserves to Be Trusted."**

OfferTrust is a full-stack Recruitment Trust Intelligence & Offer Verification platform built with Next.js 16, TypeScript, Tailwind CSS v4, NextAuth v5, React Three Fiber, D3.js, and Recharts. It enables candidates, HR teams, organizations, and security administrators to inspect offer documents using a 10-stage deterministic verification pipeline, verify corporate domains and authorized recruiters, report recruitment fraud through an evidence-reviewed lifecycle, and share compensation insights with privacy-by-default consent controls.

---

## Key Capabilities

1. **10-Stage Document Verification Engine** (`src/lib/verification/`)
   - Binary SHA-256 & normalized text fingerprinting (`fingerprint.ts`)
   - Jaccard similarity duplicate & reused-template detection
   - PDF text/metadata parsing (`pdf-parse`) and image inspection (`sharp`)
   - Regex entity extraction (`extractors.ts`): emails, phones, dates, reference IDs, compensation
   - Corporate, free webmail, disposable, and typosquatting/homoglyph domain analysis (`domain-analyzer.ts`)
   - Rule-based fraud pattern detection (`demo-analyzer.ts`) clearly labeled **Rule-based Analysis (Demo Mode)**
   - Evidence-based composite risk scoring (`risk-scorer.ts`) — never claims an organization is genuine solely from AI/heuristics

2. **Interactive Trust Network** (`/trust-network` & `/trust-network/accessible-view`)
   - D3.js force-directed intelligence graph connecting Organizations, Recruiters, Documents, Verification Reports, and Confirmed Advisories
   - Keyboard-accessible tabular alternative (`accessible-view`) for screen readers and `prefers-reduced-motion`

3. **Evidence-Based Fraud Reporting & Appeals** (`/fraud-reports`, `/appeals`)
   - Multi-step submission wizard with strict privacy & consent controls
   - Lifecycle governance (`submitted` → `pending_review` → `under_investigation` → `evidence_confirmed` / `rejected` / `resolved`) — no automatic public blacklists

4. **Privacy-by-Default Compensation Transparency** (`/compensation`, `/consent`)
   - All compensation records default to private (`isPublic: false`, `isAnonymized: true`)
   - Granular field-level consent toggles and instant revocation

5. **Role-Based Dashboards & Security Operations**
   - **Candidate**: `/dashboard`, `/verify`, `/documents`, `/organizations`, `/fraud-reports`, `/compensation`, `/consent`
   - **HR / Company**: `/hr`, `/recruiters`, `/analytics`
   - **Administrator**: `/admin`, `/admin/organizations`, `/admin/fraud-reports`, `/admin/users`, `/admin/audit`

---

## Security Architecture

- **Server-Side Auth & RBAC**: NextAuth v5 JWT sessions + `requireAuth()` / `requireSession()` guards on every private API route
- **Upload Hardening**: MIME type, extension, magic-byte signature, and 10MB size validation; UUID-named private storage outside public routes
- **Abuse & Input Protection**: Zod schema validation (`src/lib/api/validation.ts`), sliding-window rate limiting (`src/lib/api/rate-limit.ts`), and security headers (`X-Frame-Options: DENY`, `CSP`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`)
- **Zero Secret Leakage**: `sanitizeUser()` strips `passwordHash`, `sanitizeDocument()` strips internal `storagePath`

---

## Local Development

```bash
npm install --legacy-peer-deps
cp .env.example .env.local
npx tsx scripts/setup-db.ts
npm run dev
```

Open `http://localhost:3000`.

### Demo Accounts (Password: `Demo@2024!`)
| Role | Email |
| :--- | :--- |
| Candidate | `candidate@demo.com` |
| HR | `hr@demo.com` |
| Company | `company@demo.com` |
| Admin | `admin@demo.com` |

---

## Verification & Testing

```bash
npx tsc --noEmit
npm run lint
npx tsx --test tests/offertrust.test.ts
npm run build
```

---

## Production Data Isolation

The checked-in JSON database and demo credentials are for local development only. By default, production runtime does not read the sample database, and `seedDatabase()` refuses to seed demo accounts when `NODE_ENV=production` or on Vercel. Production startup requires `AUTH_SECRET` or `NEXTAUTH_SECRET`; it never falls back to the development secret. The JSON store defaults to the platform temporary directory in production; configure `DATABASE_PATH` to a protected, writable persistent location if using this storage adapter. Temporary files on Vercel and Cloud Run are not durable, and uploaded files also need persistent private storage before relying on them for production workflows.

## Deploy to Google Cloud Run

```bash
# 1. Authenticate & set your GCP project
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID

# 2. Build & deploy directly from source using the included Dockerfile
gcloud run deploy offertrust \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars "AUTH_SECRET=$(openssl rand -base64 32),NEXTAUTH_SECRET=$(openssl rand -base64 32)"
```

After deployment, update `NEXTAUTH_URL` on the Cloud Run service to your generated `https://offertrust-*.run.app` URL:

```bash
gcloud run services update offertrust \
  --region us-central1 \
  --update-env-vars "NEXTAUTH_URL=https://YOUR-CLOUD-RUN-URL"
```
