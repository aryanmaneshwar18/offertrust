import type { DomainAnalysis } from './types';

const FREE_EMAIL_PROVIDERS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.co.uk',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'protonmail.com',
  'proton.me',
  'icloud.com',
  'me.com',
  'aol.com',
  'zoho.com',
  'yandex.com',
  'mail.com',
  'gmx.com',
  'rediffmail.com',
]);

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'throwawaymail.com',
  'trashmail.com',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
  'fakeinbox.com',
  'maildrop.cc',
  'burnermail.io',
  'moakt.com',
  'mintemail.com',
]);

const ROLE_BASED_PREFIXES = new Set([
  'hr',
  'jobs',
  'careers',
  'recruitment',
  'recruiting',
  'talent',
  'onboarding',
  'admin',
  'info',
  'support',
  'hello',
  'team',
  'contact',
  'noreply',
  'no-reply',
]);

function normalizeHost(domain: string): string {
  return domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split(':')[0];
}

function extractDomainStem(domain: string): string {
  const clean = normalizeHost(domain);
  const parts = clean.split('.');
  if (parts.length <= 1) return clean;
  // Handle subdomains like careers.novatech.io -> novatech
  if (parts.length >= 3 && ['careers', 'jobs', 'hr', 'mail', 'talent'].includes(parts[0])) {
    return parts[1];
  }
  return parts[0];
}

function normalizeHomoglyphs(input: string): string {
  return input
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/3/g, 'e')
    .replace(/5/g, 's')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w');
}

function stripImpersonationTokens(stem: string): string {
  return stem
    .replace(/(?:^|-)(?:hr|careers?|jobs?|onboarding|recruit(?:ing|ment)?|talent|team|desk|corp|inc|global|official)(?:-|$)/g, '')
    .replace(/-/g, '');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function computeLookalikeScore(
  candidateDomain: string,
  localPart: string,
  isFreeOrDisposable: boolean,
  officialDomains: string[]
): { score: number; target?: string; reasons: string[] } {
  let highestScore = 0;
  let target: string | undefined;
  const reasons: string[] = [];

  const candidateStem = extractDomainStem(candidateDomain);
  const candidateNormalized = normalizeHomoglyphs(candidateStem.replace(/-/g, ''));
  const candidateStripped = stripImpersonationTokens(normalizeHomoglyphs(candidateStem));

  for (const rawOfficial of officialDomains) {
    const official = normalizeHost(rawOfficial);
    if (!official) continue;

    if (candidateDomain === official || candidateDomain.endsWith(`.${official}`)) {
      return { score: 0, reasons: [] };
    }

    const officialStem = extractDomainStem(official);
    const officialCompact = officialStem.replace(/-/g, '');

    if (isFreeOrDisposable) {
      // Check if local-part impersonates the company brand on a free provider
      const compactLocal = localPart.replace(/[._-]/g, '');
      if (officialCompact.length >= 4 && compactLocal.includes(officialCompact)) {
        highestScore = Math.max(highestScore, 0.86);
        target = official;
        reasons.push(`Free email local-part "${localPart}" references official brand "${official}"`);
      }
      continue;
    }

    // 1. Exact stem match on a different TLD or with appended HR/career tokens (e.g. novatech-careers.com)
    if (
      candidateStripped.length >= 4 &&
      (candidateStripped === officialCompact || candidateNormalized === officialCompact)
    ) {
      highestScore = Math.max(highestScore, 0.9);
      target = official;
      reasons.push(`Domain "${candidateDomain}" closely mimics official domain "${official}"`);
      continue;
    }

    // 2. Edit-distance typosquatting check on domain stem
    const dist = levenshtein(candidateStripped || candidateNormalized, officialCompact);
    const maxLen = Math.max((candidateStripped || candidateNormalized).length, officialCompact.length, 1);
    const similarity = 1 - dist / maxLen;

    if (dist > 0 && dist <= 2 && officialCompact.length >= 5) {
      const score = Number(Math.min(0.95, 0.72 + similarity * 0.25).toFixed(2));
      if (score > highestScore) {
        highestScore = score;
        target = official;
      }
      reasons.push(`Possible typosquatted domain "${candidateDomain}" similar to "${official}"`);
    } else if (similarity >= 0.72 && officialCompact.length >= 5) {
      const score = Number(Math.min(0.88, similarity).toFixed(2));
      if (score > highestScore) {
        highestScore = score;
        target = official;
      }
      reasons.push(`High lexical similarity between "${candidateDomain}" and "${official}"`);
    }
  }

  return { score: Number(highestScore.toFixed(2)), target, reasons };
}

/**
 * Analyzes a recruiter/sender email address against known official organization domains.
 */
export function analyzeDomain(email: string, companyDomains: string[]): DomainAnalysis {
  const normalizedEmail = (email ?? '').trim().toLowerCase();
  const atIndex = normalizedEmail.lastIndexOf('@');
  const localPart = atIndex > 0 ? normalizedEmail.slice(0, atIndex) : '';
  const domain = atIndex > 0 ? normalizeHost(normalizedEmail.slice(atIndex + 1)) : normalizeHost(normalizedEmail);

  const normalizedCompanyDomains = companyDomains
    .map(normalizeHost)
    .filter((d) => d.length > 0);

  if (!domain || !domain.includes('.')) {
    return {
      email: normalizedEmail,
      localPart,
      domain: domain || 'unknown',
      isCorporateDomain: false,
      isFreeEmailProvider: false,
      isDisposable: false,
      matchesVerifiedOrg: false,
      lookalikeScore: 0,
      roleBasedPrefix: false,
      riskFlags: ['Missing or malformed sender email domain'],
    };
  }

  const isFreeEmailProvider = FREE_EMAIL_PROVIDERS.has(domain);
  const isDisposable = DISPOSABLE_EMAIL_DOMAINS.has(domain);
  const isCorporateDomain = !isFreeEmailProvider && !isDisposable;

  const firstToken = localPart.split(/[._+-]/)[0] ?? '';
  const roleBasedPrefix =
    ROLE_BASED_PREFIXES.has(localPart) || ROLE_BASED_PREFIXES.has(firstToken);

  const matchedOfficialDomain = normalizedCompanyDomains.find(
    (official) => domain === official || domain.endsWith(`.${official}`)
  );
  const matchesVerifiedOrg = Boolean(matchedOfficialDomain);

  const lookalike = computeLookalikeScore(
    domain,
    localPart,
    isFreeEmailProvider || isDisposable,
    normalizedCompanyDomains
  );

  const riskFlags: string[] = [];
  if (isDisposable) {
    riskFlags.push(`Disposable temporary email provider (${domain})`);
  } else if (isFreeEmailProvider) {
    riskFlags.push(`Free consumer webmail provider (${domain}) used instead of corporate domain`);
  }

  if (!matchesVerifiedOrg && normalizedCompanyDomains.length > 0 && isCorporateDomain) {
    riskFlags.push(
      `Sender domain (${domain}) does not match expected company domain(s): ${normalizedCompanyDomains.join(', ')}`
    );
  }

  if (lookalike.reasons.length > 0) {
    riskFlags.push(...lookalike.reasons);
  }

  if (roleBasedPrefix && !matchesVerifiedOrg) {
    riskFlags.push(`Role-based sender prefix (${firstToken || localPart}@) on unverified domain`);
  }

  return {
    email: normalizedEmail,
    localPart,
    domain,
    isCorporateDomain,
    isFreeEmailProvider,
    isDisposable,
    roleBasedPrefix,
    matchesVerifiedOrg,
    matchedOfficialDomain,
    lookalikeScore: lookalike.score,
    lookalikeTarget: lookalike.target,
    hasValidMx: !isDisposable,
    hasValidSpf: matchesVerifiedOrg,
    riskFlags,
  };
}
