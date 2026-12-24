/** Ilustración del inicio: dos micheladas con escarchado, en el círculo dorado del logo. Decorativa. */
export function HeroArt({ className }: { className?: string }) {
  const sparkle = 'M0 -14 C2 -4 4 -2 14 0 C4 2 2 4 0 14 C-2 4 -4 2 -14 0 C-4 -2 -2 -4 0 -14 Z';
  const heart = 'M0 7 C-14 -4 -9 -16 0 -9 C9 -16 14 -4 0 7 Z';
  return (
    <svg viewBox="0 0 440 440" aria-hidden="true" focusable="false" className={className}>
      <circle cx="220" cy="220" r="204" fill="none" stroke="#c48a5a" strokeWidth="2.5" />
      <circle cx="220" cy="220" r="194" fill="none" stroke="#e2bf9c" strokeWidth="1" />
      <circle cx="220" cy="220" r="184" fill="#fad0de" />
      <ellipse cx="222" cy="352" rx="136" ry="11" fill="#4a1426" opacity="0.14" />

      {/* Michelada de tamarindo */}
      <g>
        <rect x="170" y="52" width="9" height="160" rx="4.5" fill="#b83a63" transform="rotate(12 174 130)" />
        <path d="M108 138 H222 L207 330 Q206 342 194 342 H136 Q124 342 123 330 Z" fill="#ffffff" fillOpacity="0.55" />
        <path d="M112 166 H218 L204 326 Q203 334 194 334 H136 Q127 334 126 326 Z" fill="#8a4b24" />
        <path d="M112 166 H218 L215 198 H115 Z" fill="#a8643a" />
        <rect x="128" y="186" width="34" height="34" rx="8" fill="#fff" opacity="0.34" transform="rotate(-12 145 203)" />
        <rect x="168" y="214" width="30" height="30" rx="8" fill="#fff" opacity="0.3" transform="rotate(14 183 229)" />
        <rect x="102" y="128" width="126" height="14" rx="7" fill="#c8402b" />
        <g fill="#e8a23a">
          <circle cx="114" cy="135" r="2" /><circle cx="130" cy="132" r="2" /><circle cx="148" cy="136" r="2" />
          <circle cx="166" cy="132" r="2" /><circle cx="184" cy="136" r="2" /><circle cx="202" cy="132" r="2" /><circle cx="218" cy="135" r="2" />
        </g>
        <circle cx="226" cy="128" r="21" fill="#9bc53d" />
        <circle cx="226" cy="128" r="16" fill="#e4f2a8" />
        <g stroke="#9bc53d" strokeWidth="2">
          <path d="M226 112 V144" /><path d="M210 128 H242" /><path d="M215 117 L237 139" /><path d="M237 117 L215 139" />
        </g>
      </g>

      {/* Michelada de frutos rojos */}
      <g>
        <rect x="318" y="62" width="9" height="150" rx="4.5" fill="#d1343a" transform="rotate(-10 322 130)" />
        <path d="M236 112 H356 L340 330 Q339 342 327 342 H265 Q253 342 252 330 Z" fill="#ffffff" fillOpacity="0.55" />
        <path d="M240 142 H352 L337 326 Q336 334 327 334 H265 Q256 334 255 326 Z" fill="#a3153f" />
        <path d="M240 142 H352 L349 176 H243 Z" fill="#c93a63" />
        <rect x="262" y="168" width="36" height="36" rx="8" fill="#fff" opacity="0.32" transform="rotate(10 280 186)" />
        <rect x="296" y="206" width="32" height="32" rx="8" fill="#fff" opacity="0.28" transform="rotate(-14 312 222)" />
        <rect x="230" y="104" width="132" height="14" rx="7" fill="#d1343a" />
        <g fill="#fff" opacity="0.85">
          <circle cx="244" cy="111" r="1.8" /><circle cx="262" cy="108" r="1.8" /><circle cx="282" cy="112" r="1.8" />
          <circle cx="302" cy="108" r="1.8" /><circle cx="322" cy="112" r="1.8" /><circle cx="342" cy="109" r="1.8" />
        </g>
        <g fill="#7a1f4d">
          <circle cx="262" cy="96" r="10" /><circle cx="276" cy="102" r="9" /><circle cx="270" cy="88" r="9" />
        </g>
        <path d="M300 92 C292 76 316 72 316 90 C316 104 300 104 300 92 Z" fill="#e0314f" />
        <path d="M304 84 L312 76 L318 84 Z" fill="#4f8a2b" />
      </g>

      {/* Destellos y corazones, como en el flyer */}
      <g fill="#c48a5a">
        <path d={sparkle} transform="translate(84 112)" />
        <path d={sparkle} transform="translate(376 84) scale(0.8)" />
        <path d={sparkle} transform="translate(366 330) scale(0.7)" />
      </g>
      <g fill="none" stroke="#b83a63" strokeWidth="2.4" strokeLinejoin="round">
        <path d={heart} transform="translate(74 290) rotate(-12)" />
        <path d={heart} transform="translate(388 214) scale(0.8) rotate(10)" />
      </g>
    </svg>
  );
}
