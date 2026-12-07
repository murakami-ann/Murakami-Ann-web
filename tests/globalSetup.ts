import { execSync } from 'node:child_process'

/** テスト用DBを毎回作り直す（TEST_DATABASE_URL が無い場合はローカルのPostgresを使う） */
export default function setup() {
  if (process.env.TEST_DATABASE_URL) return
  try {
    execSync('psql -h localhost -U postgres -c "DROP DATABASE IF EXISTS murakami_test" -c "CREATE DATABASE murakami_test"', {
      stdio: 'ignore',
    })
  } catch {
    // psql が無い環境では既存のDBをそのまま使う
  }
}
