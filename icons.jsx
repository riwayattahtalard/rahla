// Minimal line icons — single stroke, 24x24 viewBox, currentColor.

const I = ({ children, size = 22, stroke = 1.6 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
       stroke="currentColor" strokeWidth={stroke}
       strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

const Icons = {
  home: (p) => <I {...p}><path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-9z"/></I>,
  book: (p) => <I {...p}><path d="M4 4h7v16H4z M13 4h7v16h-7z M11 8h2"/></I>,
  beads: (p) => <I {...p}><circle cx="6" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="18" cy="12" r="2.2"/><path d="M2 12c0 4 4 8 10 8s10-4 10-8"/></I>,
  compass: (p) => <I {...p}><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/></I>,
  heart: (p) => <I {...p}><path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z"/></I>,
  clock: (p) => <I {...p}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></I>,
  moon: (p) => <I {...p}><path d="M20 14a8 8 0 01-10-10 8 8 0 1010 10z"/></I>,
  sun: (p) => <I {...p}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></I>,
  search: (p) => <I {...p}><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></I>,
  more: (p) => <I {...p}><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></I>,
  play: (p) => <I {...p}><path d="M6 4l14 8-14 8V4z"/></I>,
  pause: (p) => <I {...p}><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></I>,
  back: (p) => <I {...p}><path d="M15 5l-7 7 7 7"/></I>,
  forward: (p) => <I {...p}><path d="M9 5l7 7-7 7"/></I>,
  bookmark: (p) => <I {...p}><path d="M6 3h12v18l-6-4-6 4V3z"/></I>,
  settings: (p) => <I {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1A1.7 1.7 0 004.6 9a1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></I>,
  sunrise: (p) => <I {...p}><path d="M17 18a5 5 0 00-10 0M12 2v7M4.2 10.2l1.4 1.4M18.4 11.6l1.4-1.4M3 18h1M20 18h1M7 22h10"/></I>,
  sunset: (p) => <I {...p}><path d="M17 18a5 5 0 00-10 0M12 9V2M4.2 10.2l1.4 1.4M18.4 11.6l1.4-1.4M3 18h1M20 18h1M7 22h10M10 6l2 3 2-3"/></I>,
  star: (p) => <I {...p}><path d="M12 3l2.8 6 6.2.9-4.5 4.4 1 6.2L12 17.8 6.5 20.5l1-6.2L3 9.9 9.2 9z"/></I>,
  calendar: (p) => <I {...p}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></I>,
  flame: (p) => <I {...p}><path d="M12 3s4 4 4 8a4 4 0 01-8 0c0-2 1-3 1-3s-2 1-2 4a6 6 0 1012 0c0-6-7-9-7-9z"/></I>,
  reset: (p) => <I {...p}><path d="M3 12a9 9 0 1015-6.7L21 8M21 3v5h-5"/></I>,
  volume: (p) => <I {...p}><path d="M4 9v6h4l5 4V5L8 9H4zM17 8a5 5 0 010 8M20 5a9 9 0 010 14"/></I>,
  share: (p) => <I {...p}><path d="M12 3v13M7 8l5-5 5 5M5 15v5h14v-5"/></I>,
  check: (p) => <I {...p}><path d="M5 12l5 5 9-11"/></I>,
  globe: (p) => <I {...p}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></I>,
  bell: (p) => <I {...p}><path d="M6 18V11a6 6 0 1112 0v7l2 2H4l2-2zM10 22a2 2 0 004 0"/></I>,
  plus: (p) => <I {...p}><path d="M12 5v14M5 12h14"/></I>,
  mosque: (p) => <I {...p}><path d="M4 20V11M20 20V11M12 3c-3 2-3 5 0 7M12 3c3 2 3 5 0 7M4 11c0-3 3-4 8-4s8 1 8 4M4 20h16M8 20v-5h8v5"/></I>,
};

Object.assign(window, { Icons });
