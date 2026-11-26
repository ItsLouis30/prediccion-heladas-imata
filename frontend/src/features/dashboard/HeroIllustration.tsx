import { motion } from "motion/react";

/** Ilustración original: cordillera nevada al amanecer, con cristales de hielo. */
export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <defs>
        <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5DA9E9" />
          <stop offset="55%" stopColor="#B9DFFF" />
          <stop offset="100%" stopColor="#EAF4FF" />
        </linearGradient>
        <linearGradient id="hero-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8FC3EE" />
          <stop offset="100%" stopColor="#B9DFFF" />
        </linearGradient>
        <linearGradient id="hero-near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2F6FB0" />
          <stop offset="100%" stopColor="#1E4E8C" />
        </linearGradient>
        <radialGradient id="hero-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="800" height="420" fill="url(#hero-sky)" />
      <circle cx="610" cy="120" r="120" fill="url(#hero-sun)" />
      <circle cx="610" cy="120" r="26" fill="#FFFFFF" opacity="0.95" />
      {/* Cordillera lejana */}
      <path d="M0 300 L90 220 L150 260 L240 170 L320 240 L400 190 L480 250 L560 180 L650 245 L720 205 L800 250 L800 420 L0 420Z" fill="url(#hero-far)" opacity="0.85" />
      {/* Nieves lejanas */}
      <path d="M240 170 L268 194 L254 196 L240 186 L226 199 L214 194Z M560 180 L590 205 L574 205 L560 196 L546 207 L532 204Z M400 190 L424 210 L410 210 L400 203 L390 212Z" fill="#F8FBFF" opacity="0.9" />
      {/* Cordillera cercana */}
      <path d="M0 360 L120 250 L190 300 L300 210 L390 290 L470 240 L560 310 L660 230 L800 330 L800 420 L0 420Z" fill="url(#hero-near)" />
      <path d="M300 210 L338 244 L320 246 L304 234 L290 250 L270 238Z M660 230 L700 262 L682 262 L664 252 L648 266 L630 256Z M120 250 L150 276 L136 276 L122 268 L108 280 L96 272Z" fill="#F8FBFF" />
      {/* Altiplano helado */}
      <path d="M0 380 C160 360 300 395 420 378 C560 360 680 392 800 372 L800 420 L0 420Z" fill="#EAF4FF" />
      <path d="M0 398 C200 384 330 408 480 396 C620 386 720 404 800 394 L800 420 L0 420Z" fill="#F8FBFF" />
      {/* Cristales de hielo */}
      {[
        { x: 120, y: 90, s: 1, d: 0 },
        { x: 210, y: 140, s: 0.7, d: 1.2 },
        { x: 480, y: 70, s: 0.8, d: 0.6 },
        { x: 720, y: 60, s: 0.6, d: 1.8 },
        { x: 360, y: 120, s: 0.55, d: 2.4 },
      ].map((f, i) => (
        <motion.g
          key={i}
          transform={`translate(${f.x} ${f.y}) scale(${f.s})`}
          animate={{ opacity: [0.35, 0.9, 0.35] }}
          transition={{ duration: 5, repeat: Infinity, delay: f.d, ease: "easeInOut" }}
        >
          <g stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round">
            <path d="M0 -14V14M-12 -7L12 7M-12 7L12 -7" />
            <path d="M-3 -10L0 -7L3 -10M-3 10L0 7L3 10" />
          </g>
        </motion.g>
      ))}
    </svg>
  );
}
