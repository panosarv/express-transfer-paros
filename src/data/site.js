export const PHONE = '+30 698 091 1843';
export const PHONE_HREF = 'tel:+306980911843';
export const WHATSAPP = 'https://wa.me/306980911843';
export const EMAIL = 'info@expresstransferparos.com';
export const INSTAGRAM = 'https://www.instagram.com/expresstransfer_paros';
export const FORMSPREE = 'https://formspree.io/f/xldbkeed';

// Cal.com: set these in .env (local) and in Netlify's environment variables.
export const CAL_USERNAME = import.meta.env.VITE_CAL_USERNAME || '';
export const CAL_ORIGIN = import.meta.env.VITE_CAL_ORIGIN || 'https://app.cal.com';

export const SERVICES = [
  { id: 'airport', name: 'Airport transfers', text: 'Door to door from Paros Airport. We track your flight and wait if you’re delayed.', price: 'From €40', time: '15–45 min', photo: 'vito', trip: { type: 'transfer', pickup: 'Paros National Airport (PAS)' } },
  { id: 'port', name: 'Port transfers', text: 'Meet and greet at Parikia or Naoussa port. We wait even if the ferry is late.', price: 'From €36', time: '10–30 min', photo: 'parikia', trip: { type: 'transfer', pickup: 'Parikia / Port of Paros' } },
  { id: 'hotel', name: 'Hotel transfers', text: 'Pickups and drop-offs at any hotel or villa on the island.', price: 'From €36', time: 'Any time', photo: 'naoussa', trip: { type: 'transfer' } },
  { id: 'tours', name: 'Island tours', text: 'Half-day or full-day drives with a local guide, on a set route or your own.', price: 'From €200', time: '3–8 hours', photo: 'lefkes', trip: { type: 'tour' } },
  { id: 'weddings', name: 'Weddings and events', text: 'Elegant transfers for your day. Decorated vehicles are available.', price: 'On request', time: 'Full day', photo: 'dusk', trip: { type: 'transfer', occasion: 'Wedding or event' } },
  { id: 'vip', name: 'VIP and hourly hire', text: 'A driver at your disposal, for as long as you need.', price: 'On request', time: 'Min. 2 hours', photo: 'chauffeur', trip: { type: 'transfer', occasion: 'VIP or hourly hire' } },
];

export const VEHICLES = [
  { id: 'vito', name: 'Mercedes Vito', seats: 'Up to 8 passengers', ideal: 'Groups and families', cutout: 'car-vito', features: ['Spacious cabin', 'Premium leather', 'Climate control', 'Ample luggage space'] },
  { id: 'scala', name: 'Skoda Scala', seats: 'Up to 4 passengers', ideal: 'Couples and small groups', cutout: 'car-scala', features: ['Comfortable seating', 'Modern interior', 'Air conditioning', 'Boot storage'] },
];
