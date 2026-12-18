// The card pool for Moonlit Tide Duels. Every card belongs to one of four suits:
// tide (waves and sea beasts), moon (light and healing), star (frost and fate),
// reef (guards and growth). Creatures take a lane; spells resolve at once.
export const SUITS = {
  tide: { symbol: "≋", label: "Tide" },
  moon: { symbol: "☾", label: "Moon" },
  star: { symbol: "✦", label: "Star" },
  reef: { symbol: "❧", label: "Reef" },
};

// kind: "creature" | "spell"
// ability: guard (must be attacked first in its lane pair), swift (attacks the
// turn it lands), splash (1 damage to neighbouring enemy creatures on attack),
// frost (freezes the opposing creature when played), pierce (excess damage
// flows to the enemy hero), mend (heals your hero when played), draw (draw a
// card when played). Spells use effect instead.
export const CARDS = [
  { id: "lantern-fish", name: "Lantern Fish", suit: "tide", kind: "creature", cost: 1, atk: 2, hp: 1, art: "🐠", text: "Swift. Darts before the moon blinks.", ability: "swift" },
  { id: "foam-sprite", name: "Foam Sprite", suit: "tide", kind: "creature", cost: 1, atk: 1, hp: 2, art: "🫧", text: "Draw a card when played.", ability: "draw" },
  { id: "tide-fox", name: "Tide Fox", suit: "tide", kind: "creature", cost: 2, atk: 3, hp: 2, art: "🦊", text: "Swift. Nine tails, one splash.", ability: "swift" },
  { id: "brine-knight", name: "Brine Knight", suit: "tide", kind: "creature", cost: 3, atk: 3, hp: 4, art: "🦀", text: "Guard. The shore holds here.", ability: "guard" },
  { id: "wave-serpent", name: "Wave Serpent", suit: "tide", kind: "creature", cost: 4, atk: 5, hp: 4, art: "🐍", text: "Splash: neighbours take 1.", ability: "splash" },
  { id: "abyss-whale", name: "Abyss Whale", suit: "tide", kind: "creature", cost: 6, atk: 7, hp: 8, art: "🐋", text: "Guard. A slow, kind mountain.", ability: "guard" },

  { id: "moon-moth", name: "Moon Moth", suit: "moon", kind: "creature", cost: 1, atk: 1, hp: 1, art: "🦋", text: "Mend 2 when played.", ability: "mend" },
  { id: "paper-crane", name: "Paper Crane", suit: "moon", kind: "creature", cost: 2, atk: 2, hp: 3, art: "🕊️", text: "Draw a card when played.", ability: "draw" },
  { id: "lunar-owl", name: "Lunar Owl", suit: "moon", kind: "creature", cost: 3, atk: 4, hp: 3, art: "🦉", text: "Pierce. Sees through every wall.", ability: "pierce" },
  { id: "crescent-stag", name: "Crescent Stag", suit: "moon", kind: "creature", cost: 5, atk: 6, hp: 6, art: "🦌", text: "Mend 3 when played.", ability: "mend" },
  { id: "full-moon", name: "Full Moon", suit: "moon", kind: "spell", cost: 3, art: "🌕", text: "Mend 6. The tide forgives.", effect: "heal6" },
  { id: "moonbeam", name: "Moonbeam", suit: "moon", kind: "spell", cost: 2, art: "🌙", text: "Deal 3 to the foe, or 4 to their strongest creature.", effect: "beam" },

  { id: "frost-imp", name: "Frost Imp", suit: "star", kind: "creature", cost: 2, atk: 2, hp: 2, art: "❄️", text: "Frost: freezes the foe opposite.", ability: "frost" },
  { id: "comet-cat", name: "Comet Cat", suit: "star", kind: "creature", cost: 3, atk: 4, hp: 2, art: "🐈‍⬛", text: "Swift. Lands, already gone.", ability: "swift" },
  { id: "star-tortoise", name: "Star Tortoise", suit: "star", kind: "creature", cost: 4, atk: 2, hp: 7, art: "🐢", text: "Guard. Older than the harbour.", ability: "guard" },
  { id: "nova-drake", name: "Nova Drake", suit: "star", kind: "creature", cost: 6, atk: 8, hp: 6, art: "🐉", text: "Splash: neighbours take 1.", ability: "splash" },
  { id: "falling-star", name: "Falling Star", suit: "star", kind: "spell", cost: 4, art: "☄️", text: "Deal 3 to every enemy creature.", effect: "meteor" },
  { id: "winter-wish", name: "Winter Wish", suit: "star", kind: "spell", cost: 2, art: "✨", text: "Freeze every enemy creature.", effect: "freezeAll" },

  { id: "coral-pup", name: "Coral Pup", suit: "reef", kind: "creature", cost: 1, atk: 1, hp: 3, art: "🐚", text: "Guard. Small shell, big heart.", ability: "guard" },
  { id: "kelp-golem", name: "Kelp Golem", suit: "reef", kind: "creature", cost: 3, atk: 3, hp: 5, art: "🌿", text: "Guard. Grows where it stands.", ability: "guard" },
  { id: "pearl-siren", name: "Pearl Siren", suit: "reef", kind: "creature", cost: 4, atk: 4, hp: 5, art: "🧜‍♀️", text: "Frost: freezes the foe opposite.", ability: "frost" },
  { id: "reef-titan", name: "Reef Titan", suit: "reef", kind: "creature", cost: 7, atk: 9, hp: 9, art: "🪸", text: "Pierce. The reef itself rises.", ability: "pierce" },
  { id: "spring-tide", name: "Spring Tide", suit: "reef", kind: "spell", cost: 2, art: "🌊", text: "Draw 2 cards. The sea provides.", effect: "draw2" },
  { id: "undertow", name: "Undertow", suit: "reef", kind: "spell", cost: 3, art: "🌀", text: "Deal 4 to the strongest enemy creature.", effect: "undertow" },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));

// Each duelist brings the same 40-card deck: two copies of the cheap cards,
// one of each finisher, so games swing on timing rather than collection.
export function buildDeck() {
  const deck = [];
  for (const card of CARDS) {
    deck.push(card.id);
    if (card.cost <= 3) deck.push(card.id);
  }
  return deck;
}
