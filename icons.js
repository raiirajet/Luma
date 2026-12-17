// Original 3D Limba icons supplied by the project owner.
// Keep SVG fallback for UI actions without a matching raster icon.
const LIMBA_ICONS = Object.freeze({"home": "home", "search": "search", "heart": "favorites", "settings": "settings", "car": "car", "layers": "vehicle_cards", "sliders": "filter", "info": "info", "arrow_left": "back", "list": "vehicle_cards", "user": "profile", "globe": "location", "bookmark": "notifications", "message": "messages", "messages": "messages", "notification": "notifications", "notifications": "notifications", "profile": "profile", "camera": "camera", "lock": "lock", "security": "security", "map": "map", "location": "location", "add": "add_car", "add_car": "add_car", "vehicle_cards": "vehicle_cards"});
// Premium layered vector concepts share the same geometry and palette on Android.
export const LIMBA_EXPERIENCE_ICONS = Object.freeze({"showroom":[[7,14,16,8,25,14],[9,14,9,23,23,23,23,14],[12,23,12,18,20,18,20,23],[12,15,20,15]],"drive":[[7,17,10,12,12,11,20,11,22,12,25,17,25,22,7,22,7,17,25,17],[10,22,10,24],[22,22,22,24],[10,19,13,19],[19,19,22,19]],"performance":[[7,21,7,17,9,13,12,10,16,9,20,10,23,13,25,17,25,21],[10,16,12,17],[16,12,16,14],[22,16,20,17],[16,20,21,14]],"garage":[[7,14,16,8,25,14],[9,14,9,24,23,24,23,14],[12,24,12,16,20,16,20,24],[12,19,20,19],[12,22,20,22]],"borderless":[[16,7,22,9,25,14,25,20,21,24,16,26,11,24,7,20,7,14,11,9,16,7],[7,16,25,16],[16,7,12,12,12,20,16,26],[16,7,20,12,20,20,16,26]],"dealer":[[7,14,10,8,22,8,25,14,7,14],[8,15,8,24,24,24,24,15],[12,24,12,18,17,18,17,24],[20,18,22,18,22,21,20,21,20,18]],"admin":[[16,8,23,11,23,17,21,21,16,24,11,21,9,17,9,11,16,8],[13,17,13,15,19,15,19,19,13,19,13,17],[14,15,14,13,15,12,17,12,18,13,18,15]],"vehicle_pass":[[10,8,20,8,23,11,23,24,10,24,10,8],[20,8,20,11,23,11],[13,14,20,14],[13,18,15,20,19,16]],"comparison":[[7,10,14,10,14,23,7,23,7,10],[18,13,25,13,25,23,18,23,18,13],[9,13,12,13],[20,16,23,16],[9,19,12,19],[20,20,23,20]],"radar":[[16,8,21,9,24,13,25,17,23,21,20,24,16,25,12,24,9,21,7,17,8,13,11,9,16,8],[16,13,19,14,20,17,19,20,16,21,13,20,12,17,13,14,16,13],[16,17,22,11]],"value":[[8,9,8,24,25,24],[11,20,15,16,19,18,25,11],[21,11,25,11,25,15]],"scan":[[7,13,7,8,13,8],[19,8,25,8,25,13],[25,19,25,24,19,24],[13,24,7,24,7,19],[9,16,23,16],[13,12,19,12],[13,20,19,20]],"trust":[[16,8,23,11,23,17,21,21,16,24,11,21,9,17,9,11,16,8],[12,16,15,19,20,13]],"connect":[[7,10,20,10,20,18,12,18,9,21,9,18,7,18,7,10],[22,14,25,14,25,22,23,22,23,25,20,22,16,22,16,20],[10,13,17,13],[10,15,15,15]],"mycar":[[8,16,11,11,21,11,24,16,25,21,7,21,8,16,24,16],[10,21,10,24],[22,21,22,24],[12,8,16,5,20,8],[11,19,13,19],[19,19,21,19]],"ai_assistant":[[16,7,18,13,24,16,18,19,16,25,14,19,8,16,14,13,16,7],[23,7,24,10,27,11,24,12,23,15,22,12,19,11,22,10,23,7]]});
// Per-instance gradient IDs prevent collisions when several icons share a document.
let experienceSequence = 0;
function experienceGlyph(name, label) {
 const id = 'limba-icon-surface-' + (++experienceSequence);
 const paths = LIMBA_EXPERIENCE_ICONS[name].map(line => {
  const points = Array.from({length: line.length / 2}, (_, i) => line[i*2]+','+line[i*2+1]).join(' ');
  return '<polyline points="'+points+'" fill="none" stroke="#24364d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
 }).join('');
 return '<svg class="ui-icon experience-glyph '+label+'" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><defs><linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="0" y1="3" x2="0" y2="28"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#e1e8f0"/></linearGradient></defs><rect x="3" y="5" width="26" height="25" rx="8" fill="#8f9eb0" stroke="none"/><rect x="3" y="2" width="26" height="26" rx="8" fill="url(#'+id+')" stroke="#a9b7c7" stroke-width=".8"/><path d="M8 5.5H20" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round"/>'+paths+'</svg>';
}
// Owner-approved branded PNGs; original icon assets and all vector fallback geometry remain intact.
export const LIMBA_BRANDED_ICONS = Object.freeze(["showroom","drive","garage","performance","borderless","radar","value","scan","trust"]);
export function icon(name, cls = '') {
 const safe = String(name).replace(/[^a-z0-9_]/g, '');
 const label = String(cls).replace(/[^a-zA-Z0-9_ -]/g, '');
 if (LIMBA_BRANDED_ICONS.includes(safe)) return `<img class="ui-icon experience-glyph limba-branded-icon ${label}" src="assets/limba/premium/${safe}.png" alt="" aria-hidden="true" draggable="false" width="192" height="192">`;
 if (Object.hasOwn(LIMBA_EXPERIENCE_ICONS,safe)) return experienceGlyph(safe,label);
 const raster = Object.hasOwn(LIMBA_ICONS,safe) ? LIMBA_ICONS[safe] : null;
 if (raster) return `<img class="ui-icon limba-3d-icon ${label}" src="assets/limba/icons/${raster}.png" alt="" aria-hidden="true" draggable="false">`;
 return `<svg class="ui-icon ${label}" aria-hidden="true" focusable="false"><use href="#luma-icon-${safe}"></use></svg>`;
}