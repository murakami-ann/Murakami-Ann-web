// テスト専用の環境変数。本番・開発のDBや秘密情報は使わない
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://postgres@localhost:5432/murakami_test'
process.env.PAYLOAD_SECRET = 'test-secret-not-for-production'
process.env.NEXT_PUBLIC_SERVER_URL = 'http://localhost:3000'
process.env.MEMBERSHIP_STAGE = process.env.MEMBERSHIP_STAGE || '3'
process.env.DISCORD_ID_HMAC_SECRET = 'test-hmac'
delete process.env.R2_BUCKET
delete process.env.BREVO_API_KEY
delete process.env.TURNSTILE_SECRET_KEY
