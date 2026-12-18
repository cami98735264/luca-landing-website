-- Waitlist of the public site (decision 0018). Only what the privacy policy (section 3.5) lists.
CREATE TABLE waitlist (
  email TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  consent_version TEXT NOT NULL
);

-- Per-connection rate limit: key = truncated HMAC-SHA-256 of the IP (never the IP), 10-minute window.
-- Nothing here links to a waitlist row.
CREATE TABLE rate_limit (
  key TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX rate_limit_expires ON rate_limit (expires_at);
