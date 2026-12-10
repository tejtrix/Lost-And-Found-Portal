// Self-contained SVG item illustrations rendered as crisp data URIs
// so previews never fail offline or rely on flaky third-party image hosts.

const svgToDataUri = (svg) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;

export const ITEM_IMAGES = {
  headphonesLost: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <defs>
        <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#1e1b4b"/>
        </linearGradient>
      </defs>
      <rect width="400" height="280" fill="url(#bg1)"/>
      <circle cx="200" cy="140" r="95" fill="rgba(34,211,238,0.08)"/>
      <path d="M120 155 C120 82, 280 82, 280 155" fill="none" stroke="#1e293b" stroke-width="18" stroke-linecap="round"/>
      <path d="M124 155 C124 88, 276 88, 276 155" fill="none" stroke="#475569" stroke-width="6" stroke-linecap="round"/>
      <rect x="98" y="142" width="38" height="68" rx="18" fill="#0f172a" stroke="#64748b" stroke-width="3"/>
      <rect x="264" y="142" width="38" height="68" rx="18" fill="#0f172a" stroke="#64748b" stroke-width="3"/>
      <circle cx="117" cy="176" r="6" fill="#22d3ee"/>
      <text x="200" y="250" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Matte Black Over-Ear Headphones</text>
    </svg>
  `),
  headphonesFound: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <defs>
        <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#111827"/>
          <stop offset="100%" stop-color="#0f293a"/>
        </linearGradient>
      </defs>
      <rect width="400" height="280" fill="url(#bg2)"/>
      <rect x="75" y="185" width="250" height="44" rx="10" fill="#1e293b" opacity="0.7"/>
      <path d="M132 140 C132 76, 268 76, 268 140" fill="none" stroke="#090d16" stroke-width="16" stroke-linecap="round"/>
      <rect x="112" y="128" width="36" height="64" rx="17" fill="#111827" stroke="#94a3b8" stroke-width="2.5"/>
      <rect x="252" y="128" width="36" height="64" rx="17" fill="#111827" stroke="#94a3b8" stroke-width="2.5"/>
      <polygon points="269,144 277,156 261,156" fill="#a855f7"/>
      <text x="200" y="255" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Desk Evidence Photo • Library 2F</text>
    </svg>
  `),
  bottleLost: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <defs>
        <linearGradient id="bg3" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#091529"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
      </defs>
      <rect width="400" height="280" fill="url(#bg3)"/>
      <rect x="165" y="48" width="70" height="26" rx="6" fill="#0f172a" stroke="#64748b" stroke-width="2.5"/>
      <path d="M180 48 C180 32, 220 32, 220 48" fill="none" stroke="#94a3b8" stroke-width="4"/>
      <rect x="152" y="76" width="96" height="155" rx="20" fill="#1d4ed8" stroke="#60a5fa" stroke-width="2.5"/>
      <circle cx="200" cy="148" r="20" fill="#22d3ee" opacity="0.85"/>
      <path d="M192 148 L199 155 L210 140" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <text x="200" y="258" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Cobalt Insulated Bottle • 32oz</text>
    </svg>
  `),
  bottleFound: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <defs>
        <linearGradient id="bg4" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0c1324"/>
          <stop offset="100%" stop-color="#172554"/>
        </linearGradient>
      </defs>
      <rect width="400" height="280" fill="url(#bg4)"/>
      <rect x="155" y="78" width="90" height="148" rx="18" fill="#1e40af" stroke="#93c5fd" stroke-width="2"/>
      <rect x="168" y="50" width="64" height="26" rx="5" fill="#020617" stroke="#64748b" stroke-width="2"/>
      <circle cx="200" cy="146" r="19" fill="#38bdf8"/>
      <rect x="172" y="182" width="56" height="12" rx="4" fill="#facc15" opacity="0.9"/>
      <text x="200" y="255" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Found Near Engineering Gym</text>
    </svg>
  `),
  airpodsLost: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <rect width="400" height="280" fill="#0b1120"/>
      <circle cx="200" cy="135" r="85" fill="rgba(168,85,247,0.1)"/>
      <rect x="145" y="88" width="110" height="92" rx="28" fill="#f8fafc" stroke="#94a3b8" stroke-width="3"/>
      <line x1="145" y1="120" x2="255" y2="120" stroke="#cbd5e1" stroke-width="2.5"/>
      <circle cx="200" cy="134" r="4" fill="#22c55e"/>
      <circle cx="255" cy="100" r="14" fill="none" stroke="#22d3ee" stroke-width="4"/>
      <text x="200" y="248" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">White Earbuds Case + Cyan Clip</text>
    </svg>
  `),
  airpodsFound: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <rect width="400" height="280" fill="#0f172a"/>
      <rect x="148" y="92" width="104" height="86" rx="26" fill="#e2e8f0" stroke="#64748b" stroke-width="3"/>
      <line x1="148" y1="122" x2="252" y2="122" stroke="#94a3b8" stroke-width="2.5"/>
      <circle cx="252" cy="104" r="13" fill="none" stroke="#06b6d4" stroke-width="4"/>
      <text x="200" y="248" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Found Under Café Table #7</text>
    </svg>
  `),
  walletLost: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <rect width="400" height="280" fill="#0b1021"/>
      <rect x="112" y="84" width="176" height="114" rx="14" fill="#78350f" stroke="#d97706" stroke-width="2.5"/>
      <rect x="130" y="98" width="96" height="22" rx="4" fill="#38bdf8" opacity="0.85"/>
      <rect x="236" y="126" width="56" height="30" rx="6" fill="#92400e" stroke="#f59e0b" stroke-width="2"/>
      <circle cx="252" cy="141" r="4" fill="#fbbf24"/>
      <text x="200" y="248" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Brown Leather Bifold + Campus Card</text>
    </svg>
  `),
  walletFound: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <rect width="400" height="280" fill="#09111e"/>
      <rect x="116" y="88" width="168" height="108" rx="14" fill="#713f12" stroke="#f59e0b" stroke-width="2"/>
      <rect x="134" y="102" width="88" height="20" rx="4" fill="#0ea5e9" opacity="0.85"/>
      <rect x="232" y="128" width="54" height="28" rx="6" fill="#854d0e" stroke="#fbbf24" stroke-width="2"/>
      <text x="200" y="248" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Turned in to Student Union Desk</text>
    </svg>
  `),
  keysLost: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
      <rect width="400" height="280" fill="#0c1222"/>
      <circle cx="170" cy="128" r="28" fill="none" stroke="#cbd5e1" stroke-width="6"/>
      <rect x="192" y="122" width="76" height="12" rx="4" fill="#94a3b8"/>
      <rect x="242" y="134" width="8" height="14" fill="#94a3b8"/>
      <rect x="256" y="134" width="8" height="10" fill="#94a3b8"/>
      <rect x="128" y="152" width="46" height="62" rx="10" fill="#7c3aed" stroke="#c084fc" stroke-width="2"/>
      <text x="200" y="252" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">Silver Dorm Keys + Purple Lanyard</text>
    </svg>
  `),
};
