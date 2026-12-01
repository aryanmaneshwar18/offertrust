# Authentication — OfferTrust

OfferTrust uses **NextAuth v5** JWT session cookies for authenticated workspaces (`/dashboard`, `/verify`, `/documents`, `/fraud-reports`, `/compensation`, `/consent`, `/admin`).

- **Public Pages**: `/`, `/how-it-works`, `/security`, `/login`, `/register`, `/api/health`
- **Demo Accounts** (Password: `Demo@2024!`):
  - Candidate: `candidate@demo.com`
  - HR: `hr@demo.com`
  - Company: `company@demo.com`
  - Admin: `admin@demo.com`
- **Rate Limits**: `POST /api/documents/upload` (20 req/hr), `POST /api/fraud-reports` (15 req/hr).
