import React from "react";

interface ListeningDollMascotProps {
  sizePx: number;
  variant?: "listening" | "singing";
  isLive?: boolean;
  isThinking?: boolean;
  energy?: number;
}

export const ListeningDollMascot: React.FC<ListeningDollMascotProps> = ({
  sizePx,
  variant = "listening",
  isLive = false,
  isThinking = false,
  energy = 0.45,
}) => {
  const isSinging = variant === "singing";
  const accentPrimary = isSinging ? "#22d3ee" : isLive ? "#34d399" : "#22d3ee";
  const accentSecondary = isSinging ? "#67e8f9" : isLive ? "#67e8f9" : "#38bdf8";
  const accentGold = "#fbbf24";
  const accentGoldBright = "#fef08a";
  const clampedEnergy = Math.min(1, Math.max(0.15, energy));
  const waveScale = (0.72 + clampedEnergy * 0.42).toFixed(2);
  const gradPrefix = isSinging
    ? "synth-doll"
    : isLive
    ? "listen-doll-live"
    : "listen-doll-file";

  if (isSinging) {
    return (
      <div
        className="relative flex items-center justify-center shrink-0 pointer-events-none select-none"
        style={{ width: sizePx, height: sizePx }}
        aria-hidden="true"
      >
        {/* Radiant Aqua-Cyan + Apsara Gold aura halo behind the singing doll */}
        <div
          className="absolute inset-0 rounded-full animate-doll-aura"
          style={{
            background:
              "radial-gradient(circle, rgba(251,191,36,0.38) 0%, rgba(34,211,238,0.28) 46%, rgba(0,0,0,0) 76%)",
          }}
        />

        <svg
          viewBox="0 0 140 140"
          width={sizePx}
          height={sizePx}
          className="relative z-10 overflow-visible animate-doll-bob"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={`${gradPrefix}-crown`} x1="50" y1="6" x2="90" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="48%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <radialGradient id={`${gradPrefix}-face`} cx="50%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#fffaf5" />
              <stop offset="68%" stopColor="#fde6d2" />
              <stop offset="100%" stopColor="#f2c4a2" />
            </radialGradient>
            <linearGradient id={`${gradPrefix}-hair`} x1="70" y1="22" x2="70" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3b234d" />
              <stop offset="52%" stopColor="#241432" />
              <stop offset="100%" stopColor="#130a1b" />
            </linearGradient>
            <linearGradient id={`${gradPrefix}-dress`} x1="70" y1="98" x2="70" y2="134" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="45%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#0891b2" />
            </linearGradient>
            <linearGradient id={`${gradPrefix}-ribbon`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="55%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id={`${gradPrefix}-mic`} x1="94" y1="86" x2="114" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="50%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>

          {/* Swaying silk Apsara scarf / ribbons behind shoulders */}
          <path
            d="M38 106c-14 2-20 12-18 22 6-5 13-7 22-6"
            stroke={`url(#${gradPrefix}-ribbon)`}
            strokeWidth="4.2"
            strokeLinecap="round"
            opacity="0.88"
            className="animate-doll-ribbon-left"
          />
          <path
            d="M102 106c14 2 20 12 18 22-6-5-13-7-22-6"
            stroke={`url(#${gradPrefix}-ribbon)`}
            strokeWidth="4.2"
            strokeLinecap="round"
            opacity="0.88"
            className="animate-doll-ribbon-right"
          />

          {/* Floating golden & aqua musical notes */}
          <g className="animate-doll-note-left">
            <path
              d="M14 52V35l11-3.5v16"
              stroke={accentGoldBright}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="11.5" cy="52" r="3.4" fill={accentGold} />
            <circle cx="22.5" cy="47.5" r="3.2" fill={accentPrimary} />
          </g>
          <g className="animate-doll-note-right">
            <path
              d="M122 44V28l9 3"
              stroke={accentSecondary}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="119.5" cy="44.5" r="3.4" fill={accentGoldBright} />
          </g>

          {/* Twinkling voice sparkles */}
          <g className="animate-doll-sparkle">
            <path
              d="M27 28l1.6 4.4 4.4 1.6-4.4 1.6L27 40l-1.6-4.4L21 34l4.4-1.6L27 28z"
              fill={accentGoldBright}
            />
          </g>
          <g className="animate-doll-sparkle-delay">
            <path
              d="M112 22l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6L107 27l3.6-1.4 1.4-3.6z"
              fill={accentSecondary}
            />
          </g>

          {/* Royal Aqua-Gold Apsara Silk Bodice */}
          <path
            d="M42 128c2.5-18 14-27 28-27s25.5 9 28 27c0 3-2.5 5-5.5 5H47.5c-3 0-5.5-2-5.5-5z"
            fill={`url(#${gradPrefix}-dress)`}
            stroke={accentGoldBright}
            strokeWidth="2"
          />
          {/* Ornate golden V-collar & lotus jewel */}
          <path
            d="M52 103c5.5 7 11.5 10 18 10s12.5-3 18-10"
            stroke={accentGoldBright}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="70" cy="116" r="4" fill="#22d3ee" stroke={accentGoldBright} strokeWidth="1.5" />

          {/* Left hand poised gracefully */}
          <ellipse cx="40" cy="114" rx="7.6" ry="6.4" fill="#fde6d2" stroke="#e4b08e" strokeWidth="1.4" />

          {/* Head, Hair & Ornate Golden Apsara Tiara Group */}
          <g className="animate-doll-head-nod">
            {/* Soft back hair with gentle curled ends */}
            <path
              d="M31 70c0-25 16-43 39-43s39 18 39 43c0 18-6 31-16 36-7 3-14 4-23 4s-16-1-23-4c-10-5-16-18-16-36z"
              fill={`url(#${gradPrefix}-hair)`}
            />

            {/* Golden halo crescent behind crown */}
            <path
              d="M49 26c6-10 36-10 42 0"
              stroke="rgba(254,240,138,0.58)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* Ornate 3-spire Khmer Apsara Golden Crown (Mekuta) */}
            <path
              d="M70 4l4.4 13.5L83 11l-2.6 12.5 8.6-3.5L84.5 31h-29L51 20l8.6 3.5L57 11l8.6 6.5L70 4z"
              fill={`url(#${gradPrefix}-crown)`}
              stroke="#fffbeb"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <circle cx="70" cy="24.5" r="3" fill="#22d3ee" stroke="#fffbeb" strokeWidth="1" />
            <circle cx="58.5" cy="27" r="1.8" fill="#fef08a" />
            <circle cx="81.5" cy="27" r="1.8" fill="#fef08a" />

            {/* Golden lotus side hair ornaments */}
            <circle cx="34" cy="64" r="5" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1.2" />
            <circle cx="106" cy="64" r="5" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1.2" />
            <circle cx="34" cy="64" r="2.2" fill="#22d3ee" />
            <circle cx="106" cy="64" r="2.2" fill="#22d3ee" />

            {/* Tiny golden drop earrings */}
            <path d="M35 76v6" stroke={accentGoldBright} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="35" cy="84.5" r="2.6" fill={accentGold} />
            <path d="M105 76v6" stroke={accentGoldBright} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="105" cy="84.5" r="2.6" fill={accentGold} />

            {/* Delicate Face Oval */}
            <ellipse
              cx="70"
              cy="73"
              rx="30.5"
              ry="27.5"
              fill={`url(#${gradPrefix}-face)`}
              stroke="#f1caa8"
              strokeWidth="1.4"
            />

            {/* Graceful curved bangs */}
            <path
              d="M39 67c3-17 15-27 31-27s28 10 31 27c-5-8-11-13-19-13-5 0-8.5 3-12 6-3.5-3-7-6-12-6-8 0-14 5-19 13z"
              fill={`url(#${gradPrefix}-hair)`}
            />
            <path
              d="M53 47c5-2.6 11-4 17-4"
              stroke="rgba(254,240,138,0.48)"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Soft rosy blush cheeks */}
            <ellipse cx="51.5" cy="80" rx="6.4" ry="3.9" fill="#fb7185" opacity="0.38" />
            <ellipse cx="88.5" cy="80" rx="6.4" ry="3.9" fill="#fb7185" opacity="0.38" />

            {/* Sparkling eyes with delicate curved lashes */}
            <g className="animate-doll-blink-left">
              <ellipse cx="57" cy="71" rx="5.4" ry="6.4" fill="#1e1530" />
              <circle cx="59" cy="68.5" r="2.4" fill="#ffffff" />
              <circle cx="55.2" cy="73.4" r="1.25" fill="#67e8f9" />
              <path d="M51 67c1.6-2.2 4-3.4 6.5-3.4" stroke="#1e1530" strokeWidth="1.8" strokeLinecap="round" />
            </g>
            <g className="animate-doll-blink-right">
              <ellipse cx="83" cy="71" rx="5.4" ry="6.4" fill="#1e1530" />
              <circle cx="85" cy="68.5" r="2.4" fill="#ffffff" />
              <circle cx="81.2" cy="73.4" r="1.25" fill="#67e8f9" />
              <path d="M89 67c-1.6-2.2-4-3.4-6.5-3.4" stroke="#1e1530" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Graceful arched brows */}
            <path d="M52 60.5c3.2-2.2 7-2 10 0" stroke="#452b4f" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M78 60.5c3-2 6.8-2.2 10 0" stroke="#452b4f" strokeWidth="1.6" strokeLinecap="round" />

            {/* Expressive singing mouth gently pulsing */}
            <g className="animate-doll-mouth">
              <ellipse cx="70" cy="84.5" rx="4.8" ry="3.8" fill="#e11d48" opacity="0.88" />
              <ellipse cx="70" cy="86.2" rx="2.8" ry="1.4" fill="#fda4af" />
            </g>
          </g>

          {/* Studio Glowing Golden-Aqua Microphone + Hand */}
          <g className="animate-doll-mic-pulse">
            {/* Sound ripples radiating from microphone head */}
            <g style={{ transform: `scale(${waveScale})`, transformOrigin: "102px 86px" }}>
              <path
                d="M111 78c4 3 4 9 0 12"
                stroke={accentPrimary}
                strokeWidth="2"
                strokeLinecap="round"
                className="animate-doll-wave-pulse"
              />
              <path
                d="M117 74c5.5 4.8 5.5 14.2 0 19"
                stroke={accentGoldBright}
                strokeWidth="1.6"
                strokeLinecap="round"
                className="animate-doll-wave-pulse-delay"
              />
            </g>
            {/* Mic handle */}
            <rect
              x="98"
              y="91"
              width="7"
              height="24"
              rx="3.5"
              transform="rotate(20 98 91)"
              fill="#0f172a"
              stroke={accentGold}
              strokeWidth="1.5"
            />
            {/* Glowing mic grille head */}
            <circle cx="101.5" cy="86" r="7.5" fill={`url(#${gradPrefix}-mic)`} stroke="#fffbeb" strokeWidth="1.4" />
            <path d="M97 84h9M96.5 87.5h10" stroke="rgba(15,23,42,0.55)" strokeWidth="1.1" strokeLinecap="round" />
            {/* Right hand holding mic */}
            <ellipse cx="97" cy="105" rx="7.6" ry="6.4" fill="#fde6d2" stroke="#e4b08e" strokeWidth="1.4" />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div
      className="relative flex items-center justify-center shrink-0 pointer-events-none select-none"
      style={{ width: sizePx, height: sizePx }}
      aria-hidden="true"
    >
      {/* Subtle soundwave glow behind the doll */}
      <div
        className="absolute inset-1 rounded-full animate-doll-aura"
        style={{
          background: isLive
            ? "radial-gradient(circle, rgba(52,211,153,0.34) 0%, rgba(251,191,36,0.14) 52%, rgba(0,0,0,0) 76%)"
            : "radial-gradient(circle, rgba(34,211,238,0.34) 0%, rgba(251,191,36,0.16) 52%, rgba(0,0,0,0) 76%)",
        }}
      />

      <svg
        viewBox="0 0 140 140"
        width={sizePx}
        height={sizePx}
        className="relative z-10 overflow-visible animate-doll-bob"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`${gradPrefix}-band`} x1="22" y1="18" x2="118" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={accentPrimary} />
            <stop offset="50%" stopColor={accentSecondary} />
            <stop offset="100%" stopColor={accentGold} />
          </linearGradient>
          <radialGradient id={`${gradPrefix}-face`} cx="50%" cy="38%" r="60%">
            <stop offset="0%" stopColor="#fff7ed" />
            <stop offset="68%" stopColor="#fde6d0" />
            <stop offset="100%" stopColor="#f3c6a5" />
          </radialGradient>
          <linearGradient id={`${gradPrefix}-hair`} x1="70" y1="22" x2="70" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3b2645" />
            <stop offset="55%" stopColor="#24162d" />
            <stop offset="100%" stopColor="#140d1b" />
          </linearGradient>
          <linearGradient id={`${gradPrefix}-body`} x1="70" y1="98" x2="70" y2="132" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isLive ? "#10b981" : "#0ea5e9"} />
            <stop offset="100%" stopColor={isLive ? "#047857" : "#0369a1"} />
          </linearGradient>
          <linearGradient id={`${gradPrefix}-lotus`} x1="56" y1="10" x2="84" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={accentGoldBright} />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>

        {/* Animated floating sound notes */}
        <g className="animate-doll-note-left">
          <path
            d="M14 54V38l10-3v15"
            stroke={accentGoldBright}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="11.5" cy="54" r="3.4" fill={accentGold} />
          <circle cx="21.5" cy="50" r="3.2" fill={accentPrimary} />
        </g>

        <g className="animate-doll-note-right">
          <path
            d="M122 46V31l8 2.5"
            stroke={accentPrimary}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="119.5" cy="46.5" r="3.3" fill={accentGoldBright} />
        </g>

        {/* Tiny acoustic sound arcs pulsing beside both earcups */}
        <g style={{ transform: `scaleY(${waveScale})`, transformOrigin: "14px 72px" }}>
          <path
            d="M13 62c-3 5.5-3 14.5 0 20"
            stroke={accentPrimary}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.9"
            className="animate-doll-wave-pulse"
          />
          <path
            d="M7 57c-4.2 8.5-4.2 21.5 0 30"
            stroke={accentGold}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.72"
            className="animate-doll-wave-pulse-delay"
          />
        </g>
        <g style={{ transform: `scaleY(${waveScale})`, transformOrigin: "126px 72px" }}>
          <path
            d="M127 62c3 5.5 3 14.5 0 20"
            stroke={accentPrimary}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.9"
            className="animate-doll-wave-pulse"
          />
          <path
            d="M133 57c4.2 8.5 4.2 21.5 0 30"
            stroke={accentGold}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.72"
            className="animate-doll-wave-pulse-delay"
          />
        </g>

        {/* Shoulders / cute studio jacket */}
        <path
          d="M42 128c2-18 14-27 28-27s26 9 28 27c0 3-2.5 5-5.5 5H47.5c-3 0-5.5-2-5.5-5z"
          fill={`url(#${gradPrefix}-body)`}
          stroke={accentGold}
          strokeWidth="2"
        />
        {/* Golden collar trim */}
        <path
          d="M55 104c5 6 10 8.5 15 8.5s10-2.5 15-8.5"
          stroke={accentGoldBright}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Tiny center lotus brooch */}
        <circle cx="70" cy="115" r="3.4" fill={accentGoldBright} />

        {/* Cute waving tiny hand on the right tapping to the beat */}
        <g className="animate-doll-hand-wave">
          <ellipse cx="101" cy="111" rx="8.5" ry="7.5" fill="#fde6d0" stroke="#e4b08e" strokeWidth="1.5" />
          <circle cx="96" cy="107" r="2.2" fill="#fff2e6" />
        </g>
        {/* Left hand resting gently */}
        <ellipse cx="39" cy="114" rx="8" ry="6.8" fill="#fde6d0" stroke="#e4b08e" strokeWidth="1.5" />

        {/* Head & Hair Group (subtle nod animation) */}
        <g className="animate-doll-head-nod">
          {/* Hair back silhouette */}
          <path
            d="M32 69c0-25 16-43 38-43s38 18 38 43c0 17-7 29-17 34-6 3-13 4-21 4s-15-1-21-4c-10-5-17-17-17-34z"
            fill={`url(#${gradPrefix}-hair)`}
          />

          {/* Tiny Apsara golden crown/lotus hairpin on top */}
          <path
            d="M70 11l4.8 11.5 9.2-5.5-3.5 11.5H59.5L56 17l9.2 5.5L70 11z"
            fill={`url(#${gradPrefix}-lotus)`}
            stroke="#fff7d6"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <circle cx="70" cy="24.5" r="2.6" fill={accentPrimary} />

          {/* Over-ear Headphone Arch */}
          <path
            d="M27 69C27 42 46 25 70 25s43 17 43 44"
            stroke={`url(#${gradPrefix}-band)`}
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M33 63C36 42 51 29 70 29s34 13 37 34"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Face oval */}
          <ellipse
            cx="70"
            cy="72"
            rx="31"
            ry="28"
            fill={`url(#${gradPrefix}-face)`}
            stroke="#f1caa8"
            strokeWidth="1.5"
          />

          {/* Soft front bangs */}
          <path
            d="M38 66c3-17 15-27 32-27s29 10 32 27c-5-8-12-13-20-13-5 0-9 3-12 6-3-3-7-6-12-6-8 0-15 5-20 13z"
            fill={`url(#${gradPrefix}-hair)`}
          />
          {/* Subtle golden hair shine arc */}
          <path
            d="M52 46c5-2.6 11-4 18-4"
            stroke="rgba(254,240,138,0.45)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Rosy cheeks */}
          <ellipse cx="51" cy="79.5" rx="6.2" ry="3.8" fill="#fb7185" opacity="0.34" />
          <ellipse cx="89" cy="79.5" rx="6.2" ry="3.8" fill="#fb7185" opacity="0.34" />

          {/* Expressive blinking eyes */}
          <g className="animate-doll-blink-left">
            <ellipse cx="57" cy="71" rx="5.2" ry="6.2" fill="#1e1b2e" />
            <circle cx="58.8" cy="68.8" r="2.2" fill="#ffffff" />
            <circle cx="55.2" cy="73.2" r="1.1" fill={accentPrimary} />
          </g>
          <g className="animate-doll-blink-right">
            <ellipse cx="83" cy="71" rx="5.2" ry="6.2" fill="#1e1b2e" />
            <circle cx="84.8" cy="68.8" r="2.2" fill="#ffffff" />
            <circle cx="81.2" cy="73.2" r="1.1" fill={accentPrimary} />
          </g>

          {/* Cute eyebrows */}
          <path d="M52 61.5c3-2 7-2 10 0" stroke="#452b4f" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M78 61.5c3-2 7-2 10 0" stroke="#452b4f" strokeWidth="1.8" strokeLinecap="round" />

          {/* Cute listening / smiling mouth */}
          {isThinking ? (
            <circle
              cx="70"
              cy="84"
              r="3.6"
              fill="#e11d48"
              opacity="0.82"
              className="animate-doll-mouth"
            />
          ) : (
            <path
              d="M62.5 82c2.5 4.2 12.5 4.2 15 0"
              stroke="#b45353"
              strokeWidth="2.4"
              strokeLinecap="round"
              className="animate-doll-mouth"
            />
          )}

          {/* Left Glowing Studio Earcup */}
          <g className="animate-doll-earcup">
            <rect
              x="19"
              y="58"
              width="16"
              height="29"
              rx="8"
              fill="#0f172a"
              stroke={accentPrimary}
              strokeWidth="2.5"
            />
            <rect
              x="23.5"
              y="64"
              width="6.5"
              height="17"
              rx="3.2"
              fill={accentGold}
              opacity="0.92"
            />
          </g>

          {/* Right Glowing Studio Earcup */}
          <g className="animate-doll-earcup">
            <rect
              x="105"
              y="58"
              width="16"
              height="29"
              rx="8"
              fill="#0f172a"
              stroke={accentPrimary}
              strokeWidth="2.5"
            />
            <rect
              x="110"
              y="64"
              width="6.5"
              height="17"
              rx="3.2"
              fill={accentGold}
              opacity="0.92"
            />
          </g>

          {/* Tiny studio boom mic curving toward cheek */}
          <path
            d="M27 84c4 10 18 11 33 7.5"
            stroke="#cbd5e1"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="61.5" cy="91.2" r="3" fill={isLive ? "#34d399" : accentGoldBright} stroke="#0f172a" strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
};
