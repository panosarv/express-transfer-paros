export const TOUR_NAMES = {
  'history-tour': 'History Tour',
  'beach-tour': 'Beach Tour',
  'half-day-island-tour': 'Half-Day Island Tour',
  'full-day-island-tour': 'Full-Day Island Tour',
  'custom-tour': 'Custom Tour',
};
export const tourName = (id) => TOUR_NAMES[id] || '';
