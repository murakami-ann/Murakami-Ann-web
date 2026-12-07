/** JST（UTC+9、夏時間なし）の日付を YYYY-MM-DD で返す */
export const jstDateString = (date: Date = new Date()): string => {
  const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000)
  return jst.toISOString().slice(0, 10)
}
