// The academic year: two-week seasons, a midterm in week 2, a final in week 4, and the days nobody comes in.
export const SEASONS = ['autumn', 'winter', 'spring', 'summer'];
export function calendar(day) {
  const wd = (day - 1) % 7, c = (day - 1) % 28 + 1, season = SEASONS[Math.floor((day - 1) / 14) % 4], weekend = wd > 4;
  const holiday = c === 15 ? "Founders' Day" : c === 25 || c === 26 ? (season === 'winter' ? 'Winter Break' : 'Reading Break') : null;
  const examWeek = !weekend && !holiday ? (c >= 8 && c <= 12 ? 'midterm' : c >= 22 && c <= 26 ? 'final' : null) : null;
  return { day, wd, weekend, season, holiday, examWeek, examDay: c === 10 ? 'midterm' : c === 24 ? 'final' : null, festive: season === 'winter' && c >= 15, classes: !weekend && !holiday };
}
