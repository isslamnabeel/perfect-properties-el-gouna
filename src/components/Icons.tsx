/**
 * SVG sprite: the El Gouna starfish (#sf, traced from Iss's starfish image, coral gradient #sfg)
 * and thin line icons (#i-*). Rendered once at the top of the app; use <Ico id="pin" />.
 */
const SPRITE = `<defs><radialGradient id="sfg" gradientUnits="userSpaceOnUse" cx="104" cy="52" r="68"><stop offset="0" stop-color="#FF8A4C"/><stop offset=".55" stop-color="#E65C14"/><stop offset="1" stop-color="#C9470B"/></radialGradient></defs>
  <symbol id="sf" viewBox="58.2 12.1 112 112"><g fill="none" stroke="url(#sfg)" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"><path d="M108.1 18Q112.4 38.7 114.4 66"/><path d="M161.8 48Q143.4 56.3 115.3 67.3"/><path d="M64.1 54.2Q83.9 67 104.6 66.3"/><path d="M82.4 111.4Q101 93.6 110.4 73.6"/><path d="M148.7 104.2Q134.8 88.8 118.9 72.7"/></g><ellipse cx="114.2" cy="68.1" rx="12.9" ry="12.3" fill="url(#sfg)"/><g fill="none" stroke="#FFD2B8" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round"><path d="M107.8 21.8Q110.1 34.2 111.7 48.9"/><path d="M155.9 48.7Q144.6 53.7 130 59.6"/><path d="M67.6 55.8Q79.1 62.3 91 64.2"/><path d="M85.4 105.8Q95.6 95.3 102.6 84.1"/><path d="M144 99.2Q135.8 90.2 127 81"/></g></symbol>
<symbol id="i-cal" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/></symbol>
  <symbol id="i-bed" viewBox="0 0 24 24"><path d="M3 18.5V6.5M3 14h18v4.5M21 14v-2.5a3 3 0 0 0-3-3h-7.5V14"/><circle cx="7" cy="11" r="1.8"/></symbol>
  <symbol id="i-bath" viewBox="0 0 24 24"><path d="M3.5 12h17v2.5a4.5 4.5 0 0 1-4.5 4.5H8a4.5 4.5 0 0 1-4.5-4.5V12zM6 12V6.2A2.2 2.2 0 0 1 8.2 4h0a2.2 2.2 0 0 1 2.2 2.2M7.5 19l-1 1.8M16.5 19l1 1.8"/></symbol>
  <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5.2 5.5-5.2s4.9 1.9 5.5 5.2"/><circle cx="16.8" cy="9.5" r="2.5"/><path d="M15.8 14.4c2.5-.2 4.3 1.6 4.8 4.6"/></symbol>
  <symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></symbol>
  <symbol id="i-cam" viewBox="0 0 24 24"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10.5H4Z"/><circle cx="12" cy="13.3" r="3.4"/></symbol>
  <symbol id="i-tag" viewBox="0 0 24 24"><path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3-8.7 8.7Z"/><circle cx="8" cy="8" r="1.4"/></symbol>
  <symbol id="i-undo" viewBox="0 0 24 24"><path d="M9 7 5 11l4 4"/><path d="M5 11h9.5a4.5 4.5 0 0 1 0 9H12"/></symbol>
  <symbol id="i-local" viewBox="0 0 24 24"><circle cx="12" cy="7.5" r="3.3"/><path d="M5.5 20c.7-3.8 3.3-6 6.5-6s5.8 2.2 6.5 6"/><path d="M16.5 4.5c1.3.4 2 1.6 2 3"/></symbol>
  <symbol id="i-wa" viewBox="0 0 24 24"><path d="M4.5 20l1.2-3.8A8 8 0 1 1 8.6 19Z"/><path d="M9.2 8.6c.2-.5.5-.6.9-.6h.4l.9 2.1-.6.9a6 6 0 0 0 2.6 2.6l.9-.6 2.1.9v.4c0 .4-.1.7-.6.9-1.3.6-3.5-.2-5.1-1.8S8.6 9.9 9.2 8.6Z"/></symbol>
  <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
  <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7.5h16M4 12h16M4 16.5h16"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></symbol>
  <symbol id="i-snd" viewBox="0 0 24 24"><path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></symbol>
  <symbol id="i-wave" viewBox="0 0 24 24"><path d="M2 9.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/></symbol>
  <symbol id="i-waveoff" viewBox="0 0 24 24"><path d="M2 9.5c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/><path d="m4 3.5 16 17"/></symbol>
  <symbol id="i-mute" viewBox="0 0 24 24"><path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4Z"/><path d="m16 9.5 5 5m0-5-5 5"/></symbol>
  <symbol id="i-star" viewBox="0 0 24 24"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="i-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>
  <symbol id="i-chev" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></symbol>
  <symbol id="i-pause" viewBox="0 0 24 24"><path d="M9 6v12M15 6v12"/></symbol>
  <symbol id="i-play" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5Z"/></symbol>
  <symbol id="i-kite" viewBox="0 0 24 24"><path d="M3.5 11C6 6 12 3.5 20.5 4 19 11 14 15.5 8 16.5Z"/><path d="M8 16.5c.5 2 0 3.5-1.5 4.5"/></symbol>
  <symbol id="i-dive" viewBox="0 0 24 24"><path d="M3.5 9.5h12a3 3 0 0 1 0 6h-2l-1.5-2h-3l-1.5 2h-2a3 3 0 0 1-2-6Z"/><path d="M18.5 12.5h2V5"/></symbol>
  <symbol id="i-dune" viewBox="0 0 24 24"><path d="M2.5 18.5c3-5 6-7.5 9.5-7.5s6.5 2.5 9.5 7.5Z"/><circle cx="17.5" cy="6" r="2"/></symbol>
  <symbol id="i-swap" viewBox="0 0 24 24"><path d="M7 7h11l-3-3M17 17H6l3 3"/></symbol>
  <symbol id="i-fsea" viewBox="0 0 24 24"><path d="M3 15c2 0 2-1.5 4.5-1.5S10 15 12 15s2-1.5 4.5-1.5S19 15 21 15M3 19c2 0 2-1.5 4.5-1.5S10 19 12 19s2-1.5 4.5-1.5S19 19 21 19"/><circle cx="16" cy="7.5" r="2.5"/></symbol>
  <symbol id="i-fpool" viewBox="0 0 24 24"><path d="M8 13V5.5a2 2 0 0 1 4 0M14 13V5.5a2 2 0 0 1 4 0M8 8.5h6M8 11h6"/><path d="M3 17c2 0 2-1.5 4.5-1.5S10 17 12 17s2-1.5 4.5-1.5S19 17 21 17"/></symbol>
  <symbol id="i-fboat" viewBox="0 0 24 24"><path d="M12 3v11M12 4l6 9h-6M5 9l5 5H5"/><path d="M3.5 17h17l-2 3h-13Z"/></symbol>
  <symbol id="i-fgolf" viewBox="0 0 24 24"><path d="M9 20V3.5l8 3-8 3"/><path d="M5 20.5h10"/></symbol>
  <symbol id="i-fav" viewBox="0 0 24 24"><path d="M12 2.8Q13.4 7.2 14.6 9.6Q19.4 8.6 21.6 9.4Q18.2 12.4 16.4 14.4Q18.6 18.7 18.6 21Q14.6 18.9 12 17.6Q9.4 18.9 5.4 21Q5.4 18.7 7.6 14.4Q5.8 12.4 2.4 9.4Q4.6 8.6 9.4 9.6Q10.6 7.2 12 2.8Z"/></symbol>`;

export function Sprite() {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: SPRITE }} />;
}

export function Ico({ id, className = 'ico', style }: { id: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} aria-hidden="true" style={style}>
      <use href={`#i-${id}`} />
    </svg>
  );
}

/** The boxless 3D starfish (no box, circle or pill): the starfish itself is the button face. */
export function StarfishSvg({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true">
      <use href="#sf" />
    </svg>
  );
}
