// Original procedural card art for Moonlit Tide Duels.
//
// Every card gets a small painted scene drawn as inline SVG at render time:
// a suit-coloured night sky, a paper moon or star, layered harbour waves,
// and a dark silhouette motif unique to the card. No image files, no emoji,
// no network — the whole gallery is generated from the paths below.

const SKIES = {
  tide: ["#0b3d66", "#17719e", "#7fd4e8"],
  moon: ["#3a2a63", "#8a5aa0", "#ffd98a"],
  star: ["#1c1445", "#4b3486", "#b79cff"],
  reef: ["#063f3a", "#0f7a6d", "#57e6c9"],
};

// Silhouette motifs, drawn in a 120x84 scene. Each is a handful of paths
// filled with the silhouette colour; `detail` paths are cut in sky-light.
const MOTIFS = {
  fish: {
    body: "M18 46 Q44 22 76 34 L102 18 Q96 42 102 66 L76 50 Q44 66 18 46 Z",
    detail: "M34 40 a3.4 3.4 0 1 0 .1 0 M52 34 Q60 44 52 54",
  },
  bubbles: {
    body: "M34 58 a14 14 0 1 0 .1 0 M66 44 a18 18 0 1 0 .1 0 M92 62 a10 10 0 1 0 .1 0",
    detail: "M58 32 a5 5 0 0 1 6 5 M27 50 a4 4 0 0 1 5 4",
  },
  fox: {
    body: "M34 12 L50 30 Q60 24 70 30 L86 12 L84 42 Q82 66 60 78 Q38 66 36 42 Z",
    detail: "M46 46 a3 3 0 1 0 .1 0 M74 46 a3 3 0 1 0 .1 0 M60 58 l-4 6 h8 Z",
  },
  crab: {
    body: "M38 44 Q60 30 82 44 Q88 62 60 66 Q32 62 38 44 Z M30 30 a11 11 0 1 0 8 16 L44 44 M90 30 a11 11 0 1 1 -8 16 L76 44 M36 64 l-14 10 M84 64 l14 10 M46 67 l-8 11 M74 67 l8 11",
    detail: "M52 42 a3 3 0 1 0 .1 0 M68 42 a3 3 0 1 0 .1 0",
  },
  serpent: {
    body: "M8 64 Q34 40 52 58 Q70 76 88 52 Q100 36 112 44 L104 30 Q88 22 76 40 Q62 60 44 44 Q26 28 8 50 Z M96 22 l14 6 -12 8 Z",
    detail: "M100 30 a2.6 2.6 0 1 0 .1 0",
  },
  whale: {
    body: "M14 52 Q30 28 66 28 Q96 28 106 44 L112 30 Q116 52 104 62 Q70 76 38 66 Q16 62 14 52 Z M40 66 q4 10 14 12 q-2 -8 -6 -12 Z",
    detail: "M30 48 a3 3 0 1 0 .1 0 M22 58 Q44 66 70 62",
  },
  moth: {
    body: "M58 34 Q30 8 16 26 Q8 44 34 50 Q18 56 26 70 Q40 80 58 56 Q76 80 90 70 Q98 56 82 50 Q108 44 100 26 Q86 8 62 34 Q60 28 58 34 Z",
    detail: "M60 36 v26 M52 24 q-6 -10 -14 -12 M68 24 q6 -10 14 -12",
  },
  crane: {
    body: "M20 62 Q44 58 62 40 L96 14 Q92 34 74 46 Q96 44 104 54 Q82 62 62 56 Q44 72 24 72 Z M62 40 l-8 -18 20 10 Z",
    detail: "M88 24 a2.6 2.6 0 1 0 .1 0",
  },
  owl: {
    body: "M36 18 L48 30 Q60 24 72 30 L84 18 L86 52 Q84 74 60 78 Q36 74 34 52 Z M42 70 l-6 8 M78 70 l6 8",
    detail: "M48 44 a6 6 0 1 0 .1 0 M72 44 a6 6 0 1 0 .1 0 M60 52 l-4 6 h8 Z M44 64 q16 8 32 0",
  },
  stag: {
    body: "M44 34 Q38 12 22 6 M44 30 Q34 22 24 24 M76 34 Q82 12 98 6 M76 30 Q86 22 96 24 M42 36 Q60 26 78 36 L74 62 Q68 78 60 78 Q52 78 46 62 Z",
    detail: "M50 50 a3 3 0 1 0 .1 0 M70 50 a3 3 0 1 0 .1 0 M60 66 q-3 4 0 7 q3 -3 0 -7",
  },
  moon: {
    body: "M78 10 Q44 18 40 44 Q44 72 78 78 Q52 84 34 64 Q18 44 32 24 Q48 4 78 10 Z",
    detail: "M88 22 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4 Z",
  },
  beam: {
    body: "M86 8 Q62 14 58 36 Q62 58 86 64 Q66 70 52 54 Q40 36 52 20 Q66 4 86 8 Z M30 78 L64 34 L76 44 L46 82 Z",
    detail: "M24 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z",
  },
  snowflake: {
    body: "M60 8 v68 M30 25 l60 34 M90 25 L30 59 M60 8 l-10 10 M60 8 l10 10 M60 76 l-10 -10 M60 76 l10 -10 M30 25 l14 1 M30 25 l1 14 M90 59 l-14 -1 M90 59 l-1 -14 M90 25 l-14 1 M90 25 l-1 14 M30 59 l14 -1 M30 59 l1 -14",
    detail: "",
    stroke: true,
  },
  cat: {
    body: "M38 30 L34 12 L52 24 Q60 20 68 24 L86 12 L82 30 Q90 46 82 62 Q60 76 38 62 Q30 46 38 30 Z M84 62 Q104 58 102 38 Q110 62 88 72 Z",
    detail: "M48 46 a3.4 3.4 0 1 0 .1 0 M72 46 a3.4 3.4 0 1 0 .1 0 M60 56 q-3 3 0 5 q3 -2 0 -5",
  },
  turtle: {
    body: "M26 58 Q30 34 60 32 Q90 34 94 58 Q60 68 26 58 Z M94 52 q14 -8 16 2 q-6 8 -16 4 Z M36 62 l-6 12 M84 62 l6 12",
    detail: "M60 36 v26 M40 42 q8 10 4 20 M80 42 q-8 10 -4 20 M44 48 h32",
  },
  drake: {
    body: "M22 70 Q30 44 52 40 L34 16 Q58 22 66 38 Q84 28 104 34 L88 46 Q96 62 82 72 Q52 82 22 70 Z M66 38 l6 -16 10 12 Z",
    detail: "M74 38 a3 3 0 1 0 .1 0 M40 58 q14 8 30 4",
  },
  meteor: {
    body: "M84 12 a13 13 0 1 0 .1 0 M74 22 L22 66 M84 30 L38 72 M66 16 L26 48",
    detail: "M80 16 a4 4 0 0 1 5 5",
    stroke: true,
  },
  star: {
    body: "M60 8 L70 36 L100 38 L76 56 L84 86 L60 68 L36 86 L44 56 L20 38 L50 36 Z",
    detail: "M60 30 l4 14 -4 10 -4 -10 Z",
  },
  shell: {
    body: "M60 14 Q92 26 90 56 Q88 78 60 80 Q32 78 30 56 Q28 26 60 14 Z",
    detail: "M60 20 v54 M42 28 q-6 24 2 44 M78 28 q6 24 -2 44 M30 56 q30 10 60 0",
  },
  kelp: {
    body: "M34 80 Q26 54 38 36 Q48 20 40 6 Q56 22 48 40 Q40 58 48 80 Z M72 80 Q64 50 78 32 Q90 18 82 4 Q98 22 88 42 Q80 60 88 80 Z",
    detail: "M42 66 q6 -4 10 0 M80 62 q6 -4 10 0",
  },
  siren: {
    body: "M60 10 a11 11 0 1 0 .1 0 M48 26 Q60 20 72 26 L76 48 Q88 58 84 76 Q70 64 60 66 Q50 64 36 76 Q32 58 44 48 Z M44 34 Q28 40 24 56 M76 34 Q92 40 96 56",
    detail: "M54 16 a2.4 2.4 0 1 0 .1 0 M66 16 a2.4 2.4 0 1 0 .1 0",
  },
  coral: {
    body: "M56 80 V44 M56 56 Q38 52 34 32 M56 48 Q74 44 78 24 M34 32 q-10 -2 -12 -14 M34 38 q-12 0 -18 -10 M78 24 q10 -4 10 -16 M78 32 q12 -2 16 -12 M56 44 q-4 -14 4 -24",
    detail: "",
    stroke: true,
  },
  wave: {
    body: "M6 66 Q30 30 62 34 Q92 38 88 18 Q108 34 100 58 Q92 80 58 78 Q22 76 6 66 Z M88 18 q14 2 16 16 q-10 -2 -16 -16",
    detail: "M28 60 q20 -14 44 -8 M44 48 q14 -8 28 -4",
  },
  whirlpool: {
    body: "M60 42 m-34 0 a34 20 0 1 0 68 0 a34 20 0 1 0 -68 0 M60 42 m-22 0 a22 13 0 1 0 44 0 a22 13 0 1 0 -44 0 M60 42 m-10 0 a10 6 0 1 0 20 0 a10 6 0 1 0 -20 0",
    detail: "",
    stroke: true,
  },
  eel: {
    body: "M10 58 Q36 30 58 48 Q80 66 104 34 L112 44 Q88 80 58 62 Q34 48 14 70 Z M98 26 l14 4 -10 10 Z",
    detail: "M102 34 a2.6 2.6 0 1 0 .1 0 M30 52 l6 8 M48 46 l6 8",
  },
  jellyfish: {
    body: "M32 44 Q34 16 60 14 Q86 16 88 44 Q74 54 60 50 Q46 54 32 44 Z M40 52 q-6 14 2 26 M56 54 q-4 14 2 24 M72 52 q6 14 -2 26 M86 48 q8 12 2 24",
    detail: "M48 32 a3 3 0 1 0 .1 0 M70 30 a2.4 2.4 0 1 0 .1 0",
    stroke: false,
  },
  bat: {
    body: "M60 30 Q44 10 16 16 Q26 30 20 44 Q34 40 42 52 Q50 42 60 46 Q70 42 78 52 Q86 40 100 44 Q94 30 104 16 Q76 10 60 30 Z M52 26 l-4 -12 12 6 M68 26 l4 -12 -12 6",
    detail: "M52 36 a2.8 2.8 0 1 0 .1 0 M68 36 a2.8 2.8 0 1 0 .1 0",
  },
  heron: {
    body: "M28 70 Q44 66 54 50 Q60 36 58 24 L84 12 L64 30 Q70 48 58 62 L66 78 M50 64 L44 80 M54 50 Q76 44 92 56 Q72 62 54 58 Z",
    detail: "M72 20 a2.4 2.4 0 1 0 .1 0",
  },
  wolf: {
    body: "M36 14 L50 28 Q60 22 70 28 L84 14 L82 44 L68 74 Q60 82 52 74 L38 44 Z",
    detail: "M48 44 a3 3 0 1 0 .1 0 M72 44 a3 3 0 1 0 .1 0 M60 62 l-5 7 h10 Z",
  },
  golem: {
    body: "M42 22 h36 l8 22 -6 34 H40 L34 44 Z M34 44 L16 62 l10 10 14 -14 M86 44 l18 18 -10 10 -14 -14 M48 22 l4 -12 h16 l4 12",
    detail: "M50 40 a3.4 3.4 0 1 0 .1 0 M70 40 a3.4 3.4 0 1 0 .1 0 M44 60 h32",
  },
  lantern: {
    body: "M48 12 h24 M44 20 h32 l4 34 q-20 12 -40 0 Z M52 66 h16 M60 74 v8 M38 34 h44",
    detail: "M60 30 q8 10 0 20 q-8 -10 0 -20",
  },
  anchor: {
    body: "M60 10 a8 8 0 1 0 .1 0 M60 18 v52 M38 30 h44 M28 52 q2 24 32 26 q30 -2 32 -26 M28 52 l-6 14 M28 52 l14 4 M92 52 l6 14 M92 52 l-14 4",
    detail: "",
    stroke: true,
  },
  kraken: {
    body: "M36 46 Q38 16 60 14 Q82 16 84 46 Q72 54 60 52 Q48 54 36 46 Z M40 52 q-14 10 -8 26 M54 54 q-6 14 2 24 M68 54 q6 14 -2 24 M82 52 q14 10 8 26",
    detail: "M48 36 a4 4 0 1 0 .1 0 M72 36 a4 4 0 1 0 .1 0",
  },
  phoenix: {
    body: "M60 44 Q40 18 14 20 Q30 34 28 50 Q42 44 50 56 Q44 70 52 82 Q56 68 60 62 Q64 68 68 82 Q76 70 70 56 Q78 44 92 50 Q90 34 106 20 Q80 18 60 44 Z M54 30 q6 -12 16 -14 l-4 12 q6 2 6 8 q-10 4 -18 -6",
    detail: "M64 26 a2.6 2.6 0 1 0 .1 0",
  },
  shield: {
    body: "M60 8 L94 20 V46 Q94 72 60 84 Q26 72 26 46 V20 Z",
    detail: "M60 20 v50 M38 32 q22 8 44 0 M46 52 q14 10 28 0",
  },
  bloom: {
    body: "M60 44 Q48 24 60 10 Q72 24 60 44 Q40 38 28 22 Q48 18 60 44 Q80 38 92 22 Q72 18 60 44 Q44 52 30 46 Q44 62 60 52 Q76 62 90 46 Q76 52 60 44 Z M60 52 v28 M60 66 q-14 0 -20 -12 M60 72 q14 0 20 -12",
    detail: "",
  },
  supernova: {
    body: "M60 6 L67 34 L96 24 L74 44 L104 52 L74 58 L92 82 L66 64 L60 92 L53 64 L28 82 L46 58 L16 52 L46 44 L24 24 L53 34 Z",
    detail: "M60 38 a9 9 0 1 0 .1 0",
  },
};

// A stable little hash so each card's stars and moon sit in their own places.
function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}

export function cardArt(card) {
  const [deep, mid, glow] = SKIES[card.suit];
  const motif = MOTIFS[card.motif] ?? MOTIFS.moon;
  const seed = hash(card.id);
  const moonX = 18 + Math.round(seed * 84);
  const stars = [0, 1, 2, 3, 4, 5].map((i) => {
    const x = Math.round(((seed * (i + 3) * 37) % 1) * 112) + 4;
    const y = 6 + Math.round(((seed * (i + 5) * 53) % 1) * 30);
    return `<circle cx="${x}" cy="${y}" r="${i % 2 ? 1.1 : 1.6}" fill="#ffffff" opacity="0.85"/>`;
  }).join("");
  const gid = `sky-${card.id}`;
  const paint = motif.stroke
    ? `fill="none" stroke="#0a1836" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`
    : `fill="#0a1836"`;
  return `<svg viewBox="0 0 120 84" role="img" aria-label="${card.name} artwork" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${deep}"/><stop offset="0.62" stop-color="${mid}"/>
      <stop offset="1" stop-color="${glow}"/>
    </linearGradient></defs>
    <rect width="120" height="84" fill="url(#${gid})"/>
    ${stars}
    <circle cx="${moonX}" cy="16" r="9" fill="#fff3cf" opacity="0.95"/>
    <circle cx="${moonX + 4}" cy="13" r="7.5" fill="${deep}" opacity="0.55"/>
    <path d="M0 66 Q20 58 40 66 T80 66 T120 66 V84 H0 Z" fill="#081630" opacity="0.55"/>
    <path d="M0 74 Q20 67 40 74 T80 74 T120 74 V84 H0 Z" fill="#050f26" opacity="0.75"/>
    <g ${paint}><path d="${motif.body}"/></g>
    ${motif.detail ? `<g fill="none" stroke="${glow}" stroke-width="2.2" stroke-linecap="round"><path d="${motif.detail}"/></g>` : ""}
  </svg>`;
}

// Portrait medallions for the duelists: a hooded warden, a frost oracle,
// a drowned queen, and the player's lantern-bearer. Same silhouette style.
const PORTRAITS = {
  duelist: "M60 14 a15 15 0 1 0 .1 0 M34 84 Q38 52 60 50 Q82 52 86 84 Z M88 30 h16 M96 30 v10 M88 40 h16 l3 18 q-11 7 -22 0 Z",
  warden: "M60 6 L86 44 Q60 34 34 44 Z M44 44 a16 15 0 1 0 32 0 a16 15 0 1 0 -32 0 M30 84 Q36 60 60 58 Q84 60 90 84 Z",
  oracle: "M60 8 a17 17 0 1 0 .1 0 M60 25 v14 M34 84 Q40 56 60 54 Q80 56 86 84 Z M22 34 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 Z M98 22 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z",
  queen: "M38 26 L46 8 L60 22 L74 8 L82 26 Q60 18 38 26 Z M44 40 a16 15 0 1 0 32 0 a16 15 0 1 0 -32 0 M28 84 Q34 58 60 56 Q86 58 92 84 Z",
};

export function heroArt(kind, suit = "moon") {
  const [deep, mid, glow] = SKIES[suit];
  const gid = `hero-${kind}`;
  return `<svg viewBox="0 0 120 84" role="img" aria-label="${kind} portrait">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${mid}"/>
    </linearGradient></defs>
    <rect width="120" height="84" rx="10" fill="url(#${gid})"/>
    <circle cx="96" cy="15" r="8" fill="#fff3cf"/>
    <path d="M0 70 Q20 63 40 70 T80 70 T120 70 V84 H0 Z" fill="#050f26" opacity="0.7"/>
    <g fill="#0a1836"><path d="${PORTRAITS[kind] ?? PORTRAITS.duelist}"/></g>
    <circle cx="52" cy="40" r="2.4" fill="${glow}"/><circle cx="68" cy="40" r="2.4" fill="${glow}"/>
  </svg>`;
}
