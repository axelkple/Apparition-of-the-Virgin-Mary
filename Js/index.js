
// ── Colour palette ─────────────────────────────────────────────
const COLORS = [
  '#f0a500', '#f85149', '#3fb950', '#58a6ff',
  '#bc8cff', '#ff7b72', '#39d353', '#79c0ff',
];

// ── State ──────────────────────────────────────────────────────
let markers = [];          // { id, lat, lng, title, desc, color, leafletMarker }
let pendingLatLng = null;  // set when user clicks map
let editingId = null;      // set when editing existing
let selectedColor = COLORS[0];

// ── Map setup ──────────────────────────────────────────────────
const map = L.map('map', {
  center: [20, 0],
  zoom: 3,
  zoomControl: true,
});

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors',
  maxZoom: 18,
}).addTo(map);

// Click on map → open modal
map.on('click', e => {
  pendingLatLng = e.latlng;
  editingId = null;
  openModal(e.latlng.lat, e.latlng.lng);
});

// ── Custom icon factory ────────────────────────────────────────
function makeIcon(color) {
  return L.divIcon({
    className: '',
    html: `<div class="custom-pin" style="background:${color}"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -30],
  });
}

// ── Popup HTML factory ─────────────────────────────────────────
function makePopupHTML(m) {
  return `
    <div class="popup-inner">
      <div class="popup-title">${escHtml(m.title || 'Untitled Pin')}</div>
      ${m.desc ? `<div class="popup-desc">${escHtml(m.desc)}</div>` : ''}
      <div class="popup-coords">${m.lat.toFixed(5)}, ${m.lng.toFixed(5)}</div>
      <div class="popup-actions">
        <button class="btn" onclick="editMarker('${m.id}')">✎ Edit</button>
        <button class="btn btn-danger" onclick="deleteMarker('${m.id}')">✕ Delete</button>
      </div>
    </div>`;
}

// ── Add / update marker on map ─────────────────────────────────
function addLeafletMarker(m) {
  const lm = L.marker([m.lat, m.lng], { icon: makeIcon(m.color) })
    .addTo(map)
    .bindPopup(makePopupHTML(m), { maxWidth: 320 });
  m.leafletMarker = lm;
}

// ── Save marker (new or edit) ──────────────────────────────────
function saveMarker() {
  const title = document.getElementById('input-title').value.trim();
  const desc  = document.getElementById('input-desc').value.trim();
  const lat   = parseFloat(document.getElementById('input-lat').value);
  const lng   = parseFloat(document.getElementById('input-lng').value);

  if (isNaN(lat) || isNaN(lng)) { alert('Please enter valid coordinates.'); return; }

  if (editingId) {
    // Update existing
    const m = markers.find(x => x.id === editingId);
    if (!m) return;
    m.title = title; m.desc = desc; m.lat = lat; m.lng = lng; m.color = selectedColor;
    m.leafletMarker.setLatLng([lat, lng]);
    m.leafletMarker.setIcon(makeIcon(m.color));
    m.leafletMarker.setPopupContent(makePopupHTML(m));
  } else {
    // New
    const m = { id: uid(), lat, lng, title, desc, color: selectedColor };
    markers.push(m);
    addLeafletMarker(m);
    m.leafletMarker.openPopup();
  }

  closeModal();
  renderSidebar();
  hideHint();
}

// ── Delete marker ──────────────────────────────────────────────
window.deleteMarker = function(id) {
  const idx = markers.findIndex(m => m.id === id);
  if (idx === -1) return;
  map.removeLayer(markers[idx].leafletMarker);
  markers.splice(idx, 1);
  renderSidebar();
};

// ── Edit marker ────────────────────────────────────────────────
window.editMarker = function(id) {
  const m = markers.find(x => x.id === id);
  if (!m) return;
  editingId = id;
  pendingLatLng = null;
  openModal(m.lat, m.lng, m);
  m.leafletMarker.closePopup();
};

// ── Clear all ──────────────────────────────────────────────────
document.getElementById('btn-clear-all').addEventListener('click', () => {
  if (!markers.length) return;
  if (!confirm('Remove all markers?')) return;
  markers.forEach(m => map.removeLayer(m.leafletMarker));
  markers = [];
  renderSidebar();
});

// ── Manual add ────────────────────────────────────────────────
document.getElementById('btn-add-manual').addEventListener('click', () => {
  pendingLatLng = null;
  editingId = null;
  openModal(0, 0);
});

// ── Sidebar ────────────────────────────────────────────────────
const sidebar = document.getElementById('sidebar');
document.getElementById('btn-toggle-sidebar').addEventListener('click', () => sidebar.classList.toggle('open'));
document.getElementById('btn-close-sidebar').addEventListener('click', () => sidebar.classList.remove('open'));

function renderSidebar() {
  const list = document.getElementById('sidebar-list');
  if (!markers.length) {
    list.innerHTML = `<div class="sidebar-empty">No markers yet.<br/>Click the map or use<br/>"Add Marker" to get started.</div>`;
    return;
  }
  list.innerHTML = markers.map(m => `
    <div class="sidebar-item" onclick="flyTo('${m.id}')">
      <div class="sidebar-dot" style="background:${m.color}"></div>
      <div class="sidebar-item-info">
        <div class="sidebar-item-title">${escHtml(m.title || 'Untitled Pin')}</div>
        <div class="sidebar-item-coords">${m.lat.toFixed(4)}, ${m.lng.toFixed(4)}</div>
      </div>
    </div>`).join('');
}

window.flyTo = function(id) {
  const m = markers.find(x => x.id === id);
  if (!m) return;
  map.flyTo([m.lat, m.lng], 7, { duration: 1 });
  setTimeout(() => m.leafletMarker.openPopup(), 900);
  sidebar.classList.remove('open');
};

// ── Modal ──────────────────────────────────────────────────────
function buildColorSwatches() {
  const row = document.getElementById('color-row');
  row.innerHTML = COLORS.map(c => `
    <div class="color-swatch ${c === selectedColor ? 'selected' : ''}"
         style="background:${c}"
         onclick="selectColor('${c}')"></div>`).join('');
}

window.selectColor = function(c) {
  selectedColor = c;
  buildColorSwatches();
};

function openModal(lat, lng, existing) {
  document.getElementById('input-title').value = existing ? existing.title : '';
  document.getElementById('input-desc').value  = existing ? existing.desc  : '';
  document.getElementById('input-lat').value   = lat;
  document.getElementById('input-lng').value   = lng;
  selectedColor = existing ? existing.color : COLORS[0];
  buildColorSwatches();
  document.getElementById('modal-overlay').classList.add('active');
  document.getElementById('input-title').focus();
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('active');
  editingId = null;
  pendingLatLng = null;
}

document.getElementById('btn-modal-cancel').addEventListener('click', closeModal);
document.getElementById('btn-modal-save').addEventListener('click', saveMarker);
document.getElementById('modal-overlay').addEventListener('click', e => {
  if (e.target === document.getElementById('modal-overlay')) closeModal();
});

// ── Hint ───────────────────────────────────────────────────────
const hint = document.getElementById('hint');
function hideHint() { hint.classList.add('hidden'); }
map.on('click', hideHint);

// ── Utils ──────────────────────────────────────────────────────
function uid() { return Math.random().toString(36).slice(2, 10); }
function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Seed example markers ───────────────────────────────────────
const EXAMPLES = [
  { lat: 48.8584,   lng:  2.2945,   title: 'Eiffel Tower',      desc: 'Iconic iron lattice tower in Paris, France.',     color: '#f0a500' },
  { lat: 35.6895,   lng: 139.6917,  title: 'Tokyo',             desc: 'Capital of Japan; one of the world\'s largest cities.', color: '#58a6ff' },
  { lat:-33.8688,   lng: 151.2093,  title: 'Sydney',            desc: 'Home of the famous Opera House.',                color: '#3fb950' },
  { lat: 40.7128,   lng: -74.0060,  title: 'New York City',     desc: 'The Big Apple — finance, culture, skyscrapers.', color: '#f85149' },
  { lat: -1.2864,   lng:  36.8172,  title: 'Nairobi',           desc: 'Kenya\'s vibrant capital city.',                 color: '#bc8cff' },
];

EXAMPLES.forEach(e => {
  const m = { id: uid(), ...e };
  markers.push(m);
  addLeafletMarker(m);
});
renderSidebar();
