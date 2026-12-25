"""Test-wide defaults so `pytest` works on a fresh checkout with no `.env`.

`Settings` has required fields with no defaults (by design, so production
never runs on placeholder values).  These dummy values are set before any
`app` module is imported; real environment variables still take precedence.
Nothing here talks to these services: tests that need a real database opt in
via `MMCAT_MIGRATION_TEST_URL`.
"""

from __future__ import annotations

import os

_TEST_ENV = {
    "DATABASE_URL": "postgresql+asyncpg://test:test@localhost:5432/test",
    "REDIS_URL": "redis://localhost:6379/0",
    "SESSION_SECRET": "test-session-secret-at-least-32-bytes-long",
    "HASH_IP_SECRET": "test-hash-ip-secret-at-least-32-bytes-long",
    "S3_ENDPOINT": "http://localhost:9000",
    "S3_REGION": "us-east-1",
    "S3_BUCKET": "test",
    "S3_ACCESS_KEY_ID": "test",
    "S3_SECRET_ACCESS_KEY": "test",
    "S3_PUBLIC_BASE_URL": "https://cdn.example.test",
    "SMTP_HOST": "localhost",
    "SMTP_USERNAME": "test",
    "SMTP_PASSWORD": "test",
    "MAIL_FROM": "no-reply@example.test",
}

for _key, _value in _TEST_ENV.items():
    os.environ.setdefault(_key, _value)
