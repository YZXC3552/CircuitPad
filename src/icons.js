const symbols={
  chip:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx=".6"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
  rotate:'<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>',
  copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M14 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h1"/>',
  move:'<path d="M3 12h18m-9-9v18M6 9l-3 3 3 3m12-6 3 3-3 3M9 6l3-3 3 3m-6 12 3 3 3-3"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  checked:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  check:'<path d="m5 12 4 4 10-10"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.75 2.75 0 1 1 4.6 2c-1.2.95-1.9 1-1.9 2.7M12 17h.01"/>',
  upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download:'<path d="M12 3v12m5-5-5 5-5-5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  new:'<path d="M13 3H5v18h14V9zM13 3v6h6m-10 5h6m-3-3v6"/>',
  file:'<path d="M13 3H5v18h14V9zM13 3v6h6M9 13h6m-6 4h5"/>',
  edit:'<path d="m14 5 5 5m-3-7a1.5 1.5 0 0 1 2 0l3 3a1.5 1.5 0 0 1 0 2L9 20l-6 1 1-6z"/>',
  board:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 15h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m5 21 10-10 6 6"/>',
  list:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M10 9v11"/>',
  wire:'<circle cx="5" cy="18" r="2.8"/><circle cx="19" cy="6" r="2.8"/><path d="M5 15V9a3 3 0 0 1 3-3h8"/>',
  eye:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  tag:'<path d="M3 4.5A1.5 1.5 0 0 1 4.5 3H12l9 9a1.5 1.5 0 0 1 0 2l-7 7a1.5 1.5 0 0 1-2 0l-9-9Z"/><circle cx="8" cy="8" r="1.15"/>',
  undo:'<path d="M4 10h10a6 6 0 0 1 0 12h-2M9 5l-5 5 5 5" transform="translate(0 -1)"/>',
  redo:'<path d="M20 10H10a6 6 0 0 0 0 12h2M15 5l5 5-5 5" transform="translate(0 -1)"/>',
  layers:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
  fit:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  hand:'<path d="M8 12V5a1.7 1.7 0 0 1 3.4 0v6-8a1.7 1.7 0 0 1 3.4 0v8-6a1.7 1.7 0 1 1 3.4 0v7-3a1.7 1.7 0 1 1 3.4 0v6a7 7 0 0 1-7 7h-2c-3 0-4.5-1.7-6-4l-4-6c-1-1.7 1-3.5 2.5-2.2L8 13Z"/>',
  mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  rclick:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 2v8h7a7 7 0 0 0-7-8Z" fill="currentColor"/>',
  panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>'
};
function icon(name){
  return `<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">${symbols[name]}</svg>`;
}
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
