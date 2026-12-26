/** "13 dec 2026 · 8 min" */
export const noteFacts = ({ date, readingTime }: { date: string; readingTime: string }) =>
  `${new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).toLowerCase()} · ${readingTime}`;
