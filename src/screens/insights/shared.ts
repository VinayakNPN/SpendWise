import { format } from 'date-fns';

/** "4 to 10 January", or "28 December to 3 January". */
export const weekText = (start: Date, end: Date) => `${format(start, start.getMonth() === end.getMonth() ? 'd' : 'd MMMM')} to ${format(end, 'd MMMM')}`;
