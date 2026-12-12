import { ICON_PROP, TEX } from '../assets';

/**
 * The game's 3D icon set. Rendered once in App; everything else references symbols with <use href="#...">.
 * Every symbol lives in a 40x40 box (one board tile). Objects are drawn top-down with a darker
 * extruded side under the top face and a soft contact shadow, lit from the top-left.
 */
export function Sprites() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        {/* ── shared paints ── */}
        <radialGradient id="gShadow"><stop offset="0" stopColor="#000" stopOpacity=".7" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
        <linearGradient id="gSteelTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f6f9" /><stop offset=".45" stopColor="#b8bfca" /><stop offset="1" stopColor="#6c7482" /></linearGradient>
        <linearGradient id="gSteelSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a505c" /><stop offset="1" stopColor="#1c1f26" /></linearGradient>
        <linearGradient id="gDarkTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a3f4d" /><stop offset="1" stopColor="#1a1d25" /></linearGradient>
        <linearGradient id="gWoodTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e0a468" /><stop offset=".6" stopColor="#b5753f" /><stop offset="1" stopColor="#8a5631" /></linearGradient>
        <linearGradient id="gWoodSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6a4226" /><stop offset="1" stopColor="#3a2314" /></linearGradient>
        <linearGradient id="gCard" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e8cf9e" /><stop offset="1" stopColor="#b08f57" /></linearGradient>
        <linearGradient id="gLeather" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a8325a" /><stop offset="1" stopColor="#5a1630" /></linearGradient>
        <linearGradient id="gGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0b3" /><stop offset=".5" stopColor="#f2c25a" /><stop offset="1" stopColor="#b07a22" /></linearGradient>
        <linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9ecff" /><stop offset=".4" stopColor="#6f8fb8" /><stop offset="1" stopColor="#1c2a44" /></linearGradient>
        <radialGradient id="gPinkBall" cx=".35" cy=".3"><stop offset="0" stopColor="#ffd0dd" /><stop offset=".35" stopColor="#ff7aa0" /><stop offset=".75" stopColor="#FF4D7E" /><stop offset="1" stopColor="#b8264f" /></radialGradient>
        <radialGradient id="gNavy" cx=".35" cy=".3"><stop offset="0" stopColor="#56607a" /><stop offset="1" stopColor="#161a24" /></radialGradient>
        <radialGradient id="gScreen" cx=".5" cy=".5"><stop offset="0" stopColor="#ffd6e1" /><stop offset=".5" stopColor="#ff6a92" /><stop offset="1" stopColor="#7a1a36" /></radialGradient>
        <radialGradient id="gLeaf" cx=".3" cy=".3"><stop offset="0" stopColor="#9be3a4" /><stop offset=".6" stopColor="#3f9a55" /><stop offset="1" stopColor="#1d5a33" /></radialGradient>
        <linearGradient id="gPot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2ece2" /><stop offset="1" stopColor="#9c9586" /></linearGradient>
        <linearGradient id="gFabric" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4b5168" /><stop offset="1" stopColor="#23273a" /></linearGradient>
        <linearGradient id="gCloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f1e3c2" /><stop offset=".6" stopColor="#c9ad78" /><stop offset="1" stopColor="#8e7448" /></linearGradient>
        <linearGradient id="gVan" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1b1e26" /><stop offset=".5" stopColor="#3b4150" /><stop offset="1" stopColor="#1b1e26" /></linearGradient>
        <radialGradient id="gAmberGlow"><stop offset="0" stopColor="#fff1c9" /><stop offset=".35" stopColor="#F5B54A" stopOpacity=".9" /><stop offset="1" stopColor="#F5B54A" stopOpacity="0" /></radialGradient>
        <radialGradient id="gPinkGlow"><stop offset="0" stopColor="#FF4D7E" stopOpacity=".7" /><stop offset="1" stopColor="#FF4D7E" stopOpacity="0" /></radialGradient>
        <radialGradient id="poolPink"><stop offset="0" stopColor="#FF4D7E" stopOpacity="0.16" /><stop offset="1" stopColor="#FF4D7E" stopOpacity="0" /></radialGradient>
        <linearGradient id="topLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9fb4ff" stopOpacity="0.06" /><stop offset="0.6" stopColor="#9fb4ff" stopOpacity="0" /></linearGradient>
        <linearGradient id="aoDown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0.55" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
        <linearGradient id="aoRight" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0.4" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
        <linearGradient id="aoLeft" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0.4" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
        <linearGradient id="wallTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#232733" /><stop offset="1" stopColor="#191c25" /></linearGradient>
        <linearGradient id="wallFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d0e13" /><stop offset="1" stopColor="#050608" /></linearGradient>
        <linearGradient id="pathGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb3c8" /><stop offset="1" stopColor="#FF4D7E" /></linearGradient>
        {Object.entries(TEX).map(([k, href]) => (
          <pattern key={k} id={`tex-${k}`} width="80" height="80" patternUnits="userSpaceOnUse"><image href={href} width="80" height="80" /></pattern>
        ))}
        <linearGradient id="slabTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9dce2" /><stop offset="1" stopColor="#a3a9b4" /></linearGradient>
        <radialGradient id="coneGrad"><stop offset="0" stopColor="#F5B54A" stopOpacity=".62" /><stop offset=".55" stopColor="#F5B54A" stopOpacity=".3" /><stop offset="1" stopColor="#F5B54A" stopOpacity="0" /></radialGradient>
        <radialGradient id="camGrad"><stop offset="0" stopColor="#ffd27a" stopOpacity=".5" /><stop offset=".6" stopColor="#F5B54A" stopOpacity=".2" /><stop offset="1" stopColor="#F5B54A" stopOpacity="0" /></radialGradient>
        <radialGradient id="lampPool" cx=".5" cy=".2" r=".8"><stop offset="0" stopColor="#ffd9a0" stopOpacity=".42" /><stop offset=".5" stopColor="#ffcf8a" stopOpacity=".12" /><stop offset="1" stopColor="#ffcf8a" stopOpacity="0" /></radialGradient>
        <radialGradient id="ceilPool"><stop offset="0" stopColor="#fff1dc" stopOpacity=".13" /><stop offset="1" stopColor="#fff1dc" stopOpacity="0" /></radialGradient>
        <radialGradient id="vignette" r=".75"><stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".55" /></radialGradient>
        <filter id="fWallShadow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.2" /></filter>
        <pattern id="gridPat" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0V40H0" fill="none" stroke="#EDE6DC" strokeOpacity="0.05" /></pattern>
        <clipPath id="clipToken" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5" /></clipPath>
        <radialGradient id="tokenShade" cx=".35" cy=".3" r=".75"><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".55" /></radialGradient>
        <filter id="fGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <filter id="fSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>

        {/* ── furniture ── */}
        <symbol id="f-table" viewBox="0 0 40 40">
          <ellipse cx="20" cy="31" rx="15" ry="5" fill="url(#gShadow)" />
          {[[20, 5], [20, 33], [5, 19], [35, 19]].map(([x, y], i) => <rect key={i} x={x - 4} y={y - 4} width="8" height="8" rx="2.5" fill="url(#gFabric)" stroke="#0a0b0f" strokeWidth=".8" />)}
          <ellipse cx="20" cy="22" rx="11" ry="10.5" fill="url(#gWoodSide)" />
          <circle cx="20" cy="19" r="11" fill="url(#gWoodTop)" />
          <path d="M12 15a10 10 0 0 1 9-6" stroke="#ffe0bd" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity=".7" />
          <circle cx="23" cy="21" r="2.4" fill="#fff" opacity=".75" />
        </symbol>
        <symbol id="f-sofa" viewBox="0 0 40 40">
          <ellipse cx="20" cy="33" rx="17" ry="4" fill="url(#gShadow)" />
          <rect x="4" y="13" width="32" height="20" rx="5" fill="#15171f" />
          <rect x="4" y="10" width="32" height="20" rx="5" fill="url(#gFabric)" />
          <rect x="6" y="11" width="28" height="7" rx="3" fill="#5a6180" />
          <rect x="7" y="19" width="12.5" height="9" rx="2.5" fill="#3d4359" stroke="#262a3b" />
          <rect x="20.5" y="19" width="12.5" height="9" rx="2.5" fill="#3d4359" stroke="#262a3b" />
          <rect x="25" y="13.5" width="7" height="6" rx="2" fill="url(#gPinkBall)" transform="rotate(-12 28 16)" />
          <path d="M8 12.5h12" stroke="#8d95b5" strokeWidth="1.2" strokeLinecap="round" opacity=".7" />
        </symbol>
        <symbol id="f-plant" viewBox="0 0 40 40">
          <ellipse cx="20" cy="32" rx="12" ry="4" fill="url(#gShadow)" />
          <circle cx="20" cy="23" r="9" fill="#7d776b" />
          <circle cx="20" cy="21" r="9" fill="url(#gPot)" />
          <circle cx="20" cy="21" r="6.5" fill="#2a1d14" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse key={a} cx="20" cy="11" rx="4.2" ry="9" fill="url(#gLeaf)" transform={`rotate(${a + 15} 20 20)`} stroke="#153f24" strokeWidth=".6" />
          ))}
          <circle cx="20" cy="20" r="3" fill="#6bc47a" />
        </symbol>
        <symbol id="f-desk" viewBox="0 0 40 40">
          <ellipse cx="20" cy="33" rx="17" ry="4" fill="url(#gShadow)" />
          <rect x="3" y="11" width="34" height="18" rx="2.5" fill="url(#gWoodSide)" />
          <rect x="3" y="8" width="34" height="18" rx="2.5" fill="url(#gWoodTop)" />
          <rect x="9" y="10" width="16" height="3" rx="1" fill="#14161d" />
          <rect x="10" y="10.6" width="14" height="1.8" rx=".6" fill="url(#gScreen)" />
          <rect x="11" y="16" width="12" height="5" rx="1" fill="#2a2e3a" />
          <circle cx="31" cy="14" r="5" fill="url(#gAmberGlow)" opacity=".8" />
          <circle cx="31" cy="14" r="2.2" fill="#fff4d6" />
          <circle cx="17" cy="33" r="5" fill="url(#gFabric)" stroke="#0a0b0f" />
        </symbol>
        <symbol id="f-shelf" viewBox="0 0 40 40">
          <ellipse cx="20" cy="31" rx="18" ry="4" fill="url(#gShadow)" />
          <rect x="3" y="15" width="34" height="14" rx="2" fill="url(#gSteelSide)" />
          <rect x="3" y="11" width="34" height="14" rx="2" fill="url(#gSteelTop)" />
          {[[5, 'url(#gCard)'], [13, '#d8545f'], [20, 'url(#gCard)'], [28, '#5d7fb3']].map(([x, f], i) => (
            <g key={i}><rect x={+x} y="9" width="7" height="12" rx="1" fill="#1b1e26" /><rect x={+x} y="7" width="7" height="12" rx="1" fill={f as string} /><path d={`M${+x + 3.5} 7v12`} stroke="#00000033" /></g>
          ))}
        </symbol>
        <symbol id="f-bar" viewBox="0 0 40 40">
          <ellipse cx="20" cy="33" rx="18" ry="4" fill="url(#gShadow)" />
          <rect x="2" y="12" width="36" height="16" rx="4" fill="#100c0e" />
          <rect x="2" y="9" width="36" height="16" rx="4" fill="url(#gWoodTop)" />
          <rect x="4" y="11" width="32" height="4" rx="2" fill="#5a3720" opacity=".6" />
          {[[8, '#FF4D7E'], [13, '#f5b54a'], [18, '#7fd18b'], [23, '#d9ecff'], [28, '#FF4D7E'], [33, '#f5b54a']].map(([x, c], i) => (
            <g key={i}><circle cx={+x} cy="19" r="2.2" fill="#0a0b0f" /><circle cx={+x} cy="18.4" r="1.6" fill={c as string} /></g>
          ))}
          {[9, 20, 31].map((x) => <circle key={x} cx={x} cy="33" r="3.6" fill="url(#gNavy)" stroke="#0a0b0f" />)}
        </symbol>
        <symbol id="f-slots" viewBox="0 0 40 40">
          <ellipse cx="20" cy="34" rx="14" ry="4" fill="url(#gShadow)" />
          <rect x="7" y="9" width="26" height="25" rx="4" fill="#120c10" />
          <rect x="7" y="6" width="26" height="25" rx="4" fill="url(#gDarkTop)" stroke="#FF4D7E" strokeWidth="1" />
          <rect x="10" y="10" width="20" height="10" rx="2" fill="url(#gScreen)" />
          {[13.5, 20, 26.5].map((x) => <rect key={x} x={x - 2.4} y="11.5" width="4.8" height="7" rx="1" fill="#2a0e18" opacity=".55" />)}
          <circle cx="20" cy="25" r="2.6" fill="url(#gGold)" />
          <circle cx="12" cy="25" r="1.2" fill="#f5b54a" /><circle cx="28" cy="25" r="1.2" fill="#f5b54a" />
          <rect x="10" y="4" width="20" height="3" rx="1.5" fill="#FF4D7E" opacity=".9" />
        </symbol>
        <symbol id="f-counter" viewBox="0 0 40 40">
          <ellipse cx="20" cy="32" rx="18" ry="4" fill="url(#gShadow)" />
          <rect x="3" y="12" width="34" height="17" rx="2" fill="url(#gSteelSide)" />
          <rect x="3" y="9" width="34" height="17" rx="2" fill="url(#gSteelTop)" />
          {[11, 23].map((x) => <g key={x}><circle cx={x} cy="17.5" r="5" fill="#16181f" /><circle cx={x} cy="17.5" r="3.2" fill="none" stroke="#FF4D7E" strokeWidth="1.2" opacity=".8" /></g>)}
          <rect x="30" y="13" width="4" height="9" rx="1" fill="#2a2e3a" />
        </symbol>
        <symbol id="f-monitors" viewBox="0 0 40 40">
          <ellipse cx="20" cy="33" rx="18" ry="4" fill="url(#gShadow)" />
          <rect x="2" y="14" width="36" height="16" rx="3" fill="url(#gSteelSide)" />
          <rect x="2" y="11" width="36" height="16" rx="3" fill="url(#gDarkTop)" />
          {[5, 15.5, 26].map((x) => <g key={x}><rect x={x} y="5" width="9" height="9" rx="1.5" fill="#0b0c10" /><rect x={x + 1} y="6" width="7" height="6.5" rx="1" fill="url(#gScreen)" opacity=".85" /></g>)}
          <rect x="12" y="19" width="16" height="4" rx="1" fill="#14161d" />
          <circle cx="20" cy="34" r="4" fill="url(#gFabric)" stroke="#0a0b0f" />
        </symbol>
        <symbol id="f-pallet" viewBox="0 0 40 40">
          <ellipse cx="20" cy="33" rx="18" ry="4" fill="url(#gShadow)" />
          {[6, 14, 22, 30].map((y) => <rect key={y} x="3" y={y} width="34" height="5" rx="1" fill="url(#gWoodTop)" stroke="#3a2314" strokeWidth=".8" />)}
          <rect x="8" y="11" width="13" height="13" rx="1.5" fill="#5f4a2a" /><rect x="8" y="8" width="13" height="13" rx="1.5" fill="url(#gCard)" />
          <path d="M14.5 8v13" stroke="#8a6d3e" strokeWidth="1.4" />
          <rect x="22" y="16" width="11" height="11" rx="1.5" fill="#5f4a2a" /><rect x="22" y="14" width="11" height="11" rx="1.5" fill="url(#gCard)" />
          <path d="M27.5 14v11" stroke="#8a6d3e" strokeWidth="1.4" />
        </symbol>
        <symbol id="f-boxes" viewBox="0 0 40 40">
          <ellipse cx="20" cy="33" rx="16" ry="4" fill="url(#gShadow)" />
          {[[5, 14, 15], [19, 17, 15], [11, 4, 14]].map(([x, y, s], i) => (
            <g key={i}><rect x={x} y={y + 3} width={s} height={s} rx="1.5" fill="#5f4a2a" /><rect x={x} y={y} width={s} height={s} rx="1.5" fill="url(#gCard)" stroke="#8a6d3e" strokeWidth=".8" />
              <path d={`M${x + s / 2} ${y}v${s}`} stroke="#c9a46a" strokeWidth="2" /></g>
          ))}
        </symbol>

        {/* ── objects ── */}
        <symbol id="o-crate" viewBox="0 0 40 40">
          <ellipse cx="20" cy="34" rx="15" ry="4" fill="url(#gShadow)" />
          <rect x="6" y="9" width="28" height="26" rx="2.5" fill="url(#gWoodSide)" />
          <rect x="6" y="5" width="28" height="26" rx="2.5" fill="url(#gWoodTop)" stroke="#5a3720" strokeWidth="1" />
          {[11.5, 18, 24.5].map((y) => <path key={y} d={`M7 ${y}h26`} stroke="#8a5631" strokeWidth=".8" opacity=".7" />)}
          <path d="M8 7L32 29M32 7L8 29" stroke="#6a4226" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M8 6.5h24" stroke="#ffd2a3" strokeWidth="1" opacity=".6" />
        </symbol>
        <symbol id="o-vault" viewBox="0 0 40 40">
          <ellipse cx="20" cy="35" rx="17" ry="4" fill="url(#gShadow)" />
          <rect x="2" y="6" width="36" height="31" rx="4" fill="url(#gSteelSide)" />
          <rect x="2" y="2" width="36" height="31" rx="4" fill="url(#gSteelTop)" stroke="#5b6270" />
          {[[6, 6], [34, 6], [6, 29], [34, 29]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.5" fill="#4a505c" />)}
          <circle cx="20" cy="17.5" r="12.5" fill="#20232b" />
        </symbol>
        <symbol id="o-vaultdoor" viewBox="0 0 40 40">
          <circle cx="20" cy="17.5" r="11.5" fill="url(#gSteelTop)" stroke="#3b414d" strokeWidth="1.2" />
          <circle cx="20" cy="17.5" r="8.5" fill="none" stroke="#6c7482" strokeWidth=".8" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <line key={a} x1="20" y1="17.5" x2={20 + Math.cos((a * Math.PI) / 180) * 8} y2={17.5 + Math.sin((a * Math.PI) / 180) * 8} stroke="#3b414d" strokeWidth="2.2" strokeLinecap="round" />
          ))}
          <circle cx="20" cy="17.5" r="3.6" fill="url(#gPinkBall)" />
          <path d="M12 11a10 10 0 0 1 8-4" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity=".8" />
        </symbol>
        <symbol id="o-bag" viewBox="0 0 40 40">
          <ellipse cx="20" cy="35" rx="12" ry="3.5" fill="url(#gShadow)" />
          <path d="M14 10c-1-3 2-5 6-5s7 2 6 5l-2 3c6 3 9 9 8 15-1 6-6 8-12 8s-11-2-12-8c-1-6 2-12 8-15z" fill="url(#gCloth)" stroke="#6e5a36" strokeWidth="1" />
          <path d="M14.5 13h11" stroke="#6e5a36" strokeWidth="2.2" strokeLinecap="round" />
          <text x="20" y="30" textAnchor="middle" fontSize="13" fontWeight="800" fill="#5a4626" fontFamily="system-ui">$</text>
          <path d="M11 20c1-3 3-4.5 5-5.5" stroke="#fff8e8" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity=".8" />
        </symbol>
        <symbol id="o-ledger" viewBox="0 0 40 40">
          <ellipse cx="20" cy="35" rx="13" ry="3.5" fill="url(#gShadow)" />
          <rect x="9" y="8" width="23" height="27" rx="2" fill="#efe6d4" />
          <path d="M10 33.5h21M10 31.5h21" stroke="#c9bca3" strokeWidth=".8" />
          <rect x="7" y="4" width="23" height="27" rx="2.5" fill="url(#gLeather)" stroke="#3d0f20" />
          <rect x="11" y="9" width="15" height="6" rx="1" fill="none" stroke="url(#gGold)" strokeWidth="1.2" />
          <path d="M26 4v6l3-2 3 2V4" fill="url(#gGold)" transform="translate(-4 0)" />
          <path d="M8.5 6h20" stroke="#ff9ab8" strokeWidth="1" opacity=".6" />
        </symbol>
        <symbol id="o-camera" viewBox="0 0 40 40">
          <ellipse cx="20" cy="31" rx="13" ry="4" fill="url(#gShadow)" />
          <circle cx="20" cy="26" r="8" fill="#14161d" stroke="#3b414d" strokeWidth="1.2" />
          <rect x="17.5" y="16" width="5" height="10" rx="1.5" fill="url(#gSteelSide)" />
          <rect x="12" y="5" width="16" height="16" rx="4" fill="url(#gSteelSide)" transform="translate(0 2)" />
          <rect x="12" y="4" width="16" height="16" rx="4" fill="url(#gSteelTop)" stroke="#4a505c" />
          <circle cx="20" cy="7.5" r="4.6" fill="#0b0c10" />
          <circle cx="20" cy="7.5" r="3.4" fill="url(#gGlass)" />
          <circle cx="18.8" cy="6.4" r="1.1" fill="#fff" />
          <circle cx="25" cy="17" r="1.6" fill="#ff3d5e" className="rec" />
        </symbol>
        <symbol id="o-emitter" viewBox="0 0 40 40">
          <rect x="11" y="13" width="18" height="17" rx="3.5" fill="url(#gSteelSide)" />
          <rect x="11" y="10" width="18" height="17" rx="3.5" fill="url(#gSteelTop)" stroke="#4a505c" />
          <circle cx="20" cy="18.5" r="5" fill="#141008" />
          <circle cx="20" cy="18.5" r="3.4" fill="url(#gAmberGlow)" />
        </symbol>
        <symbol id="o-van" viewBox="0 0 40 40">
          <ellipse cx="20" cy="22" rx="14" ry="19" fill="url(#gShadow)" />
          {[[8, 8], [28, 8], [8, 30], [28, 30]].map(([x, y], i) => <rect key={i} x={x} y={y} width="4" height="7" rx="1.5" fill="#050608" />)}
          <rect x="9" y="1" width="22" height="38" rx="6" fill="url(#gVan)" stroke="#0a0b0f" />
          <path d="M11 9q9-5 18 0v5H11z" fill="url(#gGlass)" />
          <rect x="11.5" y="17" width="17" height="18" rx="3" fill="#2b303c" />
          <path d="M18 17v18M22 17v18" stroke="#FF4D7E" strokeWidth="1.6" />
          <rect x="6.5" y="10" width="3" height="2.4" rx="1" fill="#2b303c" /><rect x="30.5" y="10" width="3" height="2.4" rx="1" fill="#2b303c" />
          <circle cx="13" cy="3.5" r="1.4" fill="#fff4d6" /><circle cx="27" cy="3.5" r="1.4" fill="#fff4d6" />
          <path d="M12 20h3" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" strokeLinecap="round" />
        </symbol>
        <symbol id="o-door" viewBox="0 0 40 40">
          <rect x="6" y="26" width="28" height="9" rx="2" fill="#FF4D7E" opacity=".18" stroke="#FF4D7E" strokeDasharray="3 2" />
          <path d="M8 24H32" stroke="#EDE6DC" strokeWidth="2" />
          <path d="M9 24V6" stroke="url(#gWoodTop)" strokeWidth="4" strokeLinecap="round" />
          <path d="M9 6A18 18 0 0 1 27 24" fill="none" stroke="#EDE6DC" strokeWidth="1" strokeDasharray="2 2.5" opacity=".6" />
          <circle cx="9" cy="10" r="1.4" fill="url(#gGold)" />
        </symbol>
        <symbol id="o-guard" viewBox="0 0 40 40">
          <path d="M20 0L9 11h22z" fill="url(#gAmberGlow)" opacity=".85" />
          <ellipse cx="20" cy="25" rx="15" ry="13" fill="#07080b" />
          <circle cx="20" cy="21" r="15" fill="url(#gNavy)" stroke="#9aa1b0" strokeWidth="1.4" />
          <ellipse cx="20" cy="23" rx="11" ry="6.5" fill="#262c3c" stroke="#11141c" />
          <circle cx="20" cy="20" r="6.2" fill="#1c2130" />
          <path d="M14.5 17.5q5.5-6 11 0" fill="#1c2130" stroke="#11141c" />
          <path d="M15 15.2q5-4.5 10 0" fill="#30374a" />
          <circle cx="20" cy="15.6" r="1.5" fill="url(#gGold)" />
          <rect x="25" y="19" width="5" height="2.4" rx="1" fill="#f5b54a" />
          <path d="M12 13a11 11 0 0 1 8-5" stroke="#c7cedc" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity=".6" />
        </symbol>


        {/* ── medals ── */}
        {([['gold', '#fff0b3', '#f2c25a', '#9c6a1a'], ['silver', '#ffffff', '#c3c9d4', '#6c7482'], ['bronze', '#ffd9b8', '#d08a52', '#7a4524']] as const).map(([m, a, b, c]) => (
          <g key={m}>
            <linearGradient id={`gm-${m}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset=".5" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
            <symbol id={`m-${m}`} viewBox="0 0 40 40">
              <path d="M12 1h6l4 12h-6zM28 1h-6l-4 12h6z" fill="#FF4D7E" stroke="#a8244c" strokeWidth=".6" />
              <path d="M14 1h2l4 12h-2z" fill="#ffd0dd" opacity=".5" />
              <circle cx="20" cy="26.5" r="12" fill={c} />
              <circle cx="20" cy="25" r="12" fill={`url(#gm-${m})`} stroke={c} strokeWidth="1" />
              <circle cx="20" cy="25" r="8.5" fill="none" stroke={c} strokeWidth="1" opacity=".7" />
              <path d="M20 19l1.8 3.7 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill={c} opacity=".85" />
              <path d="M12.5 21a9 9 0 0 1 6-5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity=".75" />
            </symbol>
          </g>
        ))}

        {/* ── composite UI icons ── */}
        <symbol id="i-vault" viewBox="0 0 40 40"><use href="#o-vault" /><use href="#o-vaultdoor" /></symbol>
        <symbol id="i-laser" viewBox="0 0 40 40">
          <g transform="translate(-10 0) scale(.7) translate(4 10)"><use href="#o-emitter" width="40" height="40" /></g>
          <g transform="translate(22 0) scale(.7) translate(4 10)"><use href="#o-emitter" width="40" height="40" /></g>
          <path d="M8 23H32" stroke="#F5B54A" strokeWidth="2.6" filter="url(#fGlow)" />
          <path d="M8 23H32" stroke="#fff5dc" strokeWidth=".9" />
        </symbol>
      </defs>
    </svg>
  );
}

export function Ico({ id, size = 30, className }: { id: string; size?: number; className?: string }) {
  const png = ICON_PROP[id];
  if (png) return <img src={png} width={size} height={id === 'o-van' ? size * 1.6 : size} alt="" className={`ico ico--img ${className ?? ''}`} style={id === 'o-van' ? { width: size * 0.62, height: size } : undefined} />;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={`ico ${className ?? ''}`} aria-hidden>
      <use href={`#${id}`} width="40" height="40" />
    </svg>
  );
}

export const FURN_NAME: Record<string, string> = {
  sofa: 'Sofa', table: 'Table', plant: 'Palm', desk: 'Desk', shelf: 'Shelving', bar: 'Bar counter', slots: 'Slot machine',
  counter: 'Kitchen counter', monitors: 'Security desk', pallet: 'Pallet', boxes: 'Boxes',
};
