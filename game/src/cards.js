// The card pool for Moonlit Tide Duels: 36 cards across four suits —
// tide (waves and sea beasts), moon (light and healing), star (frost and
// fate), reef (guards and growth). Creatures take a lane; spells resolve
// at once. Every card names a silhouette motif painted by art.js.
export const SUITS = {
  tide: { symbol: "≋", label: "Tide", surge: "deal 1 to the enemy hero" },
  moon: { symbol: "☾", label: "Moon", surge: "mend 2 life" },
  star: { symbol: "✦", label: "Star", surge: "deal 1 to their strongest creature" },
  reef: { symbol: "❧", label: "Reef", surge: "give a friendly creature +1/+1" },
};

// Creature abilities:
//   guard    — a wall for its lane; attackers must chew through it first
//   swift    — attacks the turn it lands
//   splash   — 1 damage to neighbouring enemy creatures when it attacks
//   frost    — freezes the opposing creature when played
//   pierce   — excess damage flows through to the enemy hero
//   mend     — heals your hero when played
//   draw     — draw a card when played
//   venom    — destroys any creature it damages in combat
//   aegis    — a moonlit shield that prevents the first damage it takes
//   rally    — your other creatures gain +1 attack when it is played
//   lifesteal— damage it deals in combat heals your hero
//   thorns   — attackers that strike it take 2 damage back
// A card may carry two abilities (an array). Spells use `effect` instead.
export const CARDS = [
  // ---- Tide -------------------------------------------------------------
  { id: "lantern-fish", name: "Lantern Fish", suit: "tide", kind: "creature", cost: 1, atk: 2, hp: 1, motif: "fish", text: "Swift. Darts before the moon blinks.", ability: "swift" },
  { id: "foam-sprite", name: "Foam Sprite", suit: "tide", kind: "creature", cost: 1, atk: 1, hp: 2, motif: "bubbles", text: "Draw a card when played.", ability: "draw" },
  { id: "tide-fox", name: "Tide Fox", suit: "tide", kind: "creature", cost: 2, atk: 3, hp: 2, motif: "fox", text: "Swift. Nine tails, one splash.", ability: "swift" },
  { id: "jelly-lantern", name: "Jelly Lantern", suit: "tide", kind: "creature", cost: 2, atk: 2, hp: 3, motif: "jellyfish", text: "Thorns 2. Pretty, and it stings.", ability: "thorns" },
  { id: "brine-knight", name: "Brine Knight", suit: "tide", kind: "creature", cost: 3, atk: 3, hp: 4, motif: "crab", text: "Guard. The shore holds here.", ability: "guard" },
  { id: "storm-eel", name: "Storm Eel", suit: "tide", kind: "creature", cost: 3, atk: 4, hp: 3, motif: "eel", text: "Venom. One bite ends it.", ability: "venom" },
  { id: "wave-serpent", name: "Wave Serpent", suit: "tide", kind: "creature", cost: 4, atk: 5, hp: 4, motif: "serpent", text: "Splash: neighbours take 1.", ability: "splash" },
  { id: "abyss-whale", name: "Abyss Whale", suit: "tide", kind: "creature", cost: 6, atk: 7, hp: 8, motif: "whale", text: "Guard. A slow, kind mountain.", ability: "guard" },
  { id: "riptide", name: "Riptide", suit: "tide", kind: "spell", cost: 3, motif: "whirlpool", text: "Return their strongest creature to hand.", effect: "riptide" },

  // ---- Moon -------------------------------------------------------------
  { id: "moon-moth", name: "Moon Moth", suit: "moon", kind: "creature", cost: 1, atk: 1, hp: 1, motif: "moth", text: "Mend 2 when played.", ability: "mend" },
  { id: "paper-crane", name: "Paper Crane", suit: "moon", kind: "creature", cost: 2, atk: 2, hp: 3, motif: "crane", text: "Draw a card when played.", ability: "draw" },
  { id: "moonlit-heron", name: "Moonlit Heron", suit: "moon", kind: "creature", cost: 2, atk: 2, hp: 2, motif: "heron", text: "Rally: allies gain +1 attack.", ability: "rally" },
  { id: "lunar-owl", name: "Lunar Owl", suit: "moon", kind: "creature", cost: 3, atk: 4, hp: 3, motif: "owl", text: "Pierce. Sees through every wall.", ability: "pierce" },
  { id: "eclipse-bat", name: "Eclipse Bat", suit: "moon", kind: "creature", cost: 3, atk: 3, hp: 3, motif: "bat", text: "Lifesteal. Drinks the dark.", ability: "lifesteal" },
  { id: "crescent-stag", name: "Crescent Stag", suit: "moon", kind: "creature", cost: 5, atk: 6, hp: 6, motif: "stag", text: "Mend 3 when played.", ability: "mend" },
  { id: "full-moon", name: "Full Moon", suit: "moon", kind: "spell", cost: 3, motif: "moon", text: "Mend 6. The tide forgives.", effect: "heal6" },
  { id: "moonbeam", name: "Moonbeam", suit: "moon", kind: "spell", cost: 2, motif: "beam", text: "Deal 3 to the foe, or 4 to their strongest creature.", effect: "beam" },
  { id: "crescent-blessing", name: "Crescent Blessing", suit: "moon", kind: "spell", cost: 3, motif: "lantern", text: "Your creatures gain +1/+1.", effect: "blessing" },

  // ---- Star -------------------------------------------------------------
  { id: "frost-imp", name: "Frost Imp", suit: "star", kind: "creature", cost: 2, atk: 2, hp: 2, motif: "snowflake", text: "Frost: freezes the foe opposite.", ability: "frost" },
  { id: "comet-cat", name: "Comet Cat", suit: "star", kind: "creature", cost: 3, atk: 4, hp: 2, motif: "cat", text: "Swift. Lands, already gone.", ability: "swift" },
  { id: "star-tortoise", name: "Star Tortoise", suit: "star", kind: "creature", cost: 4, atk: 2, hp: 7, motif: "turtle", text: "Guard. Older than the harbour.", ability: "guard" },
  { id: "void-wolf", name: "Void Wolf", suit: "star", kind: "creature", cost: 4, atk: 5, hp: 3, motif: "wolf", text: "Venom. Hunts by starlight.", ability: "venom" },
  { id: "astral-golem", name: "Astral Golem", suit: "star", kind: "creature", cost: 5, atk: 4, hp: 7, motif: "golem", text: "Aegis. First blow breaks here.", ability: "aegis" },
  { id: "nova-drake", name: "Nova Drake", suit: "star", kind: "creature", cost: 6, atk: 8, hp: 6, motif: "drake", text: "Splash: neighbours take 1.", ability: "splash" },
  { id: "falling-star", name: "Falling Star", suit: "star", kind: "spell", cost: 4, motif: "meteor", text: "Deal 3 to every enemy creature.", effect: "meteor" },
  { id: "winter-wish", name: "Winter Wish", suit: "star", kind: "spell", cost: 2, motif: "star", text: "Freeze every enemy creature.", effect: "freezeAll" },
  { id: "supernova", name: "Supernova", suit: "star", kind: "spell", cost: 5, motif: "supernova", text: "Deal 5 to their strongest creature and 2 to the foe.", effect: "supernova" },

  // ---- Reef -------------------------------------------------------------
  { id: "coral-pup", name: "Coral Pup", suit: "reef", kind: "creature", cost: 1, atk: 1, hp: 3, motif: "shell", text: "Guard. Small shell, big heart.", ability: "guard" },
  { id: "kelp-golem", name: "Kelp Golem", suit: "reef", kind: "creature", cost: 3, atk: 3, hp: 5, motif: "kelp", text: "Guard. Grows where it stands.", ability: "guard" },
  { id: "brambleback", name: "Brambleback", suit: "reef", kind: "creature", cost: 3, atk: 2, hp: 5, motif: "turtle", text: "Thorns 2. Hug at your peril.", ability: "thorns" },
  { id: "pearl-siren", name: "Pearl Siren", suit: "reef", kind: "creature", cost: 4, atk: 4, hp: 5, motif: "siren", text: "Frost: freezes the foe opposite.", ability: "frost" },
  { id: "pearl-guardian", name: "Pearl Guardian", suit: "reef", kind: "creature", cost: 4, atk: 3, hp: 6, motif: "shield", text: "Guard + Aegis. The reef's shield.", ability: ["guard", "aegis"] },
  { id: "reef-titan", name: "Reef Titan", suit: "reef", kind: "creature", cost: 7, atk: 9, hp: 9, motif: "coral", text: "Pierce. The reef itself rises.", ability: "pierce" },
  { id: "spring-tide", name: "Spring Tide", suit: "reef", kind: "spell", cost: 2, motif: "wave", text: "Draw 2 cards. The sea provides.", effect: "draw2" },
  { id: "undertow", name: "Undertow", suit: "reef", kind: "spell", cost: 3, motif: "anchor", text: "Deal 4 to the strongest enemy creature.", effect: "undertow" },
  { id: "coral-bloom", name: "Coral Bloom", suit: "reef", kind: "spell", cost: 3, motif: "bloom", text: "Heal your creatures 3 and mend 3 life.", effect: "bloom" },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));

// Does this card carry the given ability? (Some cards carry two.)
export function hasAbility(card, ability) {
  return Array.isArray(card.ability)
    ? card.ability.includes(ability)
    : card.ability === ability;
}

// Build a deck. The player brings one of everything plus second copies of
// the cheapest cards, so games swing on timing. Each warden leans into two
// favoured suits: extra copies of their cheap and mid cards, and the two
// unfavoured suits only bring their creatures — wardens cast no off-suit
// spells, which gives every opponent a recognisable flavour.
export function buildDeck(favouredSuits = []) {
  const deck = [];
  for (const card of CARDS) {
    const favoured = favouredSuits.includes(card.suit);
    if (favouredSuits.length && !favoured && card.kind === "spell") continue;
    deck.push(card.id);
    if (favoured && card.cost <= 4) deck.push(card.id);
    else if (!favouredSuits.length && card.cost <= 2) deck.push(card.id);
  }
  return deck;
}
