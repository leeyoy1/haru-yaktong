// 약 그림. 색은 style.css의 [data-c]가 --c(몸), --e(테두리)로 준다
const A = {
  round: '<circle cx="32" cy="32" r="20" class="b"/><path d="M18 32h28" class="l"/><path d="M20 24a15 15 0 0 1 9-7" class="h"/>',
  oval: '<g transform="rotate(-24 32 32)"><rect x="8" y="20" width="48" height="24" rx="12" class="b"/><path d="M32 21v22" class="l"/><path d="M16 27q4-3 9-3" class="h"/></g>',
  capsule: '<g transform="rotate(-32 32 32)"><path d="M32 20h13a12 12 0 0 1 0 24H32z" class="w"/><path d="M32 20H19a12 12 0 0 0 0 24h13z" class="b"/><path d="M16 27q3-3 9-3" class="h"/></g>',
  bottle: '<rect x="24" y="6" width="16" height="10" rx="2.5" class="w"/><path d="M26 16h12v4q8 3 8 11v22q0 5-5 5H23q-5 0-5-5V31q0-8 8-11z" class="b"/><rect x="18" y="34" width="28" height="14" class="w"/><path d="M23 41h18" class="l"/>',
  sachet: '<path d="M15 10l4.250 4 4.250-4 4.250 4 4.250-4 4.250 4 4.250-4 4.250 4 4.250-4v44H15z" class="b"/><rect x="21" y="24" width="22" height="16" rx="2" class="w"/><path d="M25 32h14" class="l"/>',
  tube: '<rect x="25" y="49" width="14" height="10" rx="2.500" class="w"/><path d="M14 8h36l-6 36q-1 5-6 5H26q-5 0-6-5z" class="b"/><path d="M14 8h36v5H14z" class="w"/><path d="M23 28h18" class="l"/>',
  patch: '<rect x="10" y="13" width="44" height="38" rx="7" class="b"/><rect x="18" y="20" width="28" height="24" rx="3" class="w"/><path d="M25 28h.1M32 28h.1M39 28h.1M25 36h.1M32 36h.1M39 36h.1" class="l dot"/>',
  drop: '<path d="M29 6h6l2 12H27z" class="w"/><path d="M22 18h20v6q4 2 4 7v21q0 6-6 6H24q-6 0-6-6V31q0-5 4-7z" class="b"/><path d="M32 33q6 7 6 11a6 6 0 0 1-12 0q0-4 6-11z" class="w"/>',
  pack: '<rect x="9" y="16" width="46" height="34" rx="5" class="b"/><path d="M9 25h46" class="l"/><path d="M32 30v14M25 37h14" class="x"/>',
};
export const art = (shape, color = 0) => `<svg class="art" data-c="${+color}" viewBox="0 0 64 64" aria-hidden="true">${A[shape] || A.pack}</svg>`;
const I = {
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8v8M12 8v8M16 8v8"/>', find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  check: '<path d="M5 12.500l4.700 4.700L19.500 7.500"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>',
  box: '<rect x="3.500" y="6" width="17" height="12" rx="2.500"/><path d="M12 6v12M3.500 12h17"/>', shelf: '<rect x="4" y="3.500" width="16" height="17" rx="2"/><path d="M4 12h16M8 8.500v3.500M12 7v5M8 16.500v4M15.500 15.500v5"/>',
  send: '<path d="M20.500 3.500L10 14M20.500 3.500l-6.500 17-4-6.500-6.500-4z"/>', paper: '<path d="M6 3.500h8l4 4v13H6zM14 3.500v4h4M9 12h6M9 15.500h6"/>',
  cal: '<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10.500h16M8.500 3.500v4M15.500 3.500v4"/>', bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/>', back: '<path d="M15 5l-7 7 7 7"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', go: '<path d="M9 5l7 7-7 7"/>', out: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', bulb: '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0q-1 1-1 2H9q0-1-1-2z"/>',
};
export const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
