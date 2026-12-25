// Places used by the map, the tours and the booking form.
// Greek names are shown above the English ones, as on Paros road signs.
export const PLACES = {
  airport:      { name: 'Paros Airport',      greek: 'Αεροδρόμιο',       lat: 37.0211, lng: 25.1144, booking: 'Paros National Airport (PAS)' },
  port:         { name: 'Parikia port',       greek: 'Λιμάνι Πάρου',     lat: 37.0866, lng: 25.1495, booking: 'Parikia / Port of Paros' },
  parikia:      { name: 'Parikia',            greek: 'Παροικιά',         lat: 37.0844, lng: 25.1530 },
  krios:        { name: 'Krios Beach',        greek: 'Κριός',            lat: 37.0946, lng: 25.1375 },
  kolymbithres: { name: 'Kolymbithres',       greek: 'Κολυμπήθρες',      lat: 37.1293, lng: 25.2154, booking: 'Kolymbithres' },
  monastiri:    { name: 'Monastiri',          greek: 'Μοναστήρι',        lat: 37.1463, lng: 25.2245 },
  naoussa:      { name: 'Naoussa',            greek: 'Νάουσα',           lat: 37.1235, lng: 25.2387, booking: 'Naoussa' },
  santamaria:   { name: 'Santa Maria',        greek: 'Σάντα Μαρία',      lat: 37.1314, lng: 25.2770, booking: 'Santa Maria Beach' },
  lefkes:       { name: 'Lefkes',             greek: 'Λεύκες',           lat: 37.0558, lng: 25.2078, booking: 'Lefkes Village' },
  marpissa:     { name: 'Marpissa',           greek: 'Μάρπησσα',         lat: 37.0444, lng: 25.2485, booking: 'Marpissa' },
  kalogeros:    { name: 'Kalogeros',          greek: 'Καλόγερος',        lat: 37.0472, lng: 25.2692 },
  monastery:    { name: 'Agios Antonios',     greek: 'Άγιος Αντώνιος',   lat: 37.0467, lng: 25.2592 },
  livadi:       { name: 'Piso Livadi',        greek: 'Πίσω Λιβάδι',      lat: 37.0363, lng: 25.2583, booking: 'Piso Livadi' },
  golden:       { name: 'Golden Beach',       greek: 'Χρυσή Ακτή',       lat: 37.0099, lng: 25.2394, booking: 'Golden Beach (Chryssi Akti)' },
  drios:        { name: 'Drios',              greek: 'Δρυός',            lat: 37.0047, lng: 25.2236, booking: 'Drios' },
  faragas:      { name: 'Faragas',            greek: 'Φάραγγας',         lat: 36.9864, lng: 25.1558 },
  alyki:        { name: 'Alyki',              greek: 'Αλυκή',            lat: 36.9982, lng: 25.1375, booking: 'Alyki Village' },
  pounta:       { name: 'Pounta',             greek: 'Πούντα',           lat: 37.0375, lng: 25.1001, booking: 'Punta Port / Antiparos Ferry Terminal' },
};

/** Place key for a booking-form location, or '' when it is a typed or pinned one. */
export function placeKeyFor(location) {
  return Object.keys(PLACES).find((k) => PLACES[k].booking === location) || '';
}
