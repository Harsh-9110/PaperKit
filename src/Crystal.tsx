// Static facets and reflections, rendered once without a blur or animation loop.
export function Crystal() {
  return (
    <svg
      className="flight"
      viewBox="0 0 600 238"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pkLight" x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" />
          <stop offset="1" stopColor="#d7acff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="pkTop" x1=".5" y1="0" x2=".63" y2="1">
          <stop stopColor="#fdfcff" />
          <stop offset=".28" stopColor="#bca2ff" />
          <stop offset=".53" stopColor="#8046ff" />
          <stop offset=".69" stopColor="#a378ff" />
          <stop offset=".87" stopColor="#eddcff" />
          <stop offset="1" stopColor="#ac75ff" />
        </linearGradient>
        <linearGradient id="pkUnder" x1=".23" y1=".5" x2=".43" y2="1">
          <stop stopColor="#5020ce" />
          <stop offset=".27" stopColor="#7748f9" />
          <stop offset=".76" stopColor="#c390ff" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <linearGradient id="pkRight" x1=".1" y1=".1" x2=".97" y2=".73">
          <stop stopColor="#8245fb" />
          <stop offset=".3" stopColor="#ce9ffa" />
          <stop offset=".47" stopColor="#9e79ff" />
          <stop offset=".60" stopColor="#8463ff" />
          <stop offset=".78" stopColor="#c0baff" />
          <stop offset=".93" stopColor="#ffdeef" />
          <stop offset="1" stopColor="#fff6ff" />
        </linearGradient>
        <linearGradient id="pkRim" x1="0" y1="0" x2=".3" y2="1">
          <stop stopColor="white" />
          <stop offset=".56" stopColor="#e7dcff" />
          <stop offset="1" stopColor="#945fff" />
        </linearGradient>
        <radialGradient id="pkGlow">
          <stop stopColor="#5b26db" stopOpacity=".47" />
          <stop offset=".54" stopColor="#7e62e6" stopOpacity=".23" />
          <stop offset="1" stopColor="#b1a3ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pkShine">
          <stop stopColor="white" />
          <stop offset=".29" stopColor="#fff5c8" stopOpacity=".88" />
          <stop offset=".56" stopColor="#f7a8e6" stopOpacity=".46" />
          <stop offset="1" stopColor="#84adff" stopOpacity="0" />
        </radialGradient>
        <g id="pkPlane" strokeLinejoin="round">
          <path
            d="M221 95 Q215 92 223 90L529 19Q536 17 533 23L446 201Q444 206 439 202L385 157 323 195Q316 200 318 191L338 137Z"
            fill="#b184ff"
            stroke="#7a4cdb"
            strokeWidth="2"
          />
          <path
            d="M221 92 530 20 342 136Z"
            fill="url(#pkTop)"
            stroke="url(#pkRim)"
            strokeWidth="3"
          />
          <path
            d="M342 136 530 20 320 194Z"
            fill="url(#pkUnder)"
            stroke="#d8b9ff"
            strokeWidth="2"
          />
          <path
            d="M320 194 367 132 399 147Z"
            fill="#6940dc"
            stroke="#ab89ff"
            strokeWidth="2"
          />
          <path d="M324 190 364 143 383 156Z" fill="url(#pkUnder)" />
          <path
            d="M363 137 530 21 443 202Z"
            fill="url(#pkRight)"
            stroke="url(#pkRim)"
            strokeWidth="3"
          />
          <path
            d="M231 93 519 24 342 130Z"
            fill="none"
            stroke="#ffffff"
            strokeOpacity=".5"
            strokeWidth="1.6"
          />
          <path
            d="M345 138 323 186 351 135 521 27Z"
            fill="#fbedff"
            opacity=".7"
          />
          <path
            d="M370 138 525 27 442 196Z"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.7"
            strokeOpacity=".68"
          />
          <path d="M366 138 530 21 452 87Z" fill="white" opacity=".39" />
          <path d="M222 92 342 134 334 127Z" fill="white" />
          <path
            d="M340 135 530 20 363 137 322 191Z"
            fill="#4c1fe3"
            fillOpacity=".17"
            stroke="white"
            strokeWidth="1.2"
          />
          <path d="M527 21 444 199 494 83Z" fill="white" opacity=".78" />
        </g>
      </defs>
      <path
        d="M-10 189C139 214 158 94 324 150S508 216 620 172"
        stroke="url(#pkLight)"
        strokeWidth="2"
      />
      <path
        d="M-30 194C158 228 146 117 331 169S509 199 620 173"
        stroke="url(#pkLight)"
        strokeWidth="5"
        opacity=".46"
      />
      <ellipse cx="394" cy="204" rx="206" ry="27" fill="url(#pkGlow)" />
      <ellipse
        cx="351"
        cy="205"
        rx="153"
        ry="22"
        fill="url(#pkShine)"
        transform="rotate(-7 351 205)"
      />
      <use
        href="#pkPlane"
        transform="translate(0 268) scale(1 -.32)"
        opacity=".16"
      />
      <ellipse cx="445" cy="203" rx="62" ry="8" fill="url(#pkGlow)" />
      <use href="#pkPlane" />
      <ellipse
        cx="427"
        cy="198"
        rx="50"
        ry="9"
        fill="url(#pkShine)"
        opacity=".64"
        transform="rotate(-32 427 198)"
      />
    </svg>
  );
}
