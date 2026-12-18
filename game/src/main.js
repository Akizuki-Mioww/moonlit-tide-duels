// Moonlit Tide Duels: a three-lane card battler against the harbour wardens.
//
// Rules in brief: each duelist has 30 life, a deck of tide/moon/star/reef
// cards and three lanes. Moonlight (energy) starts at 1, grows by 1 each
// round up to 8, and refills every turn. Play creatures into empty lanes
// and cast spells; when you end your turn your creatures attack the
// creature opposite them, or the enemy hero if that lane is open. Playing
// a second card of the same suit in one turn triggers a Tide Surge.
// Before the duel you draft one of three relics; each of the three wardens
// brings a favoured pair of suits and a hero power that fires every third
// round. First hero to 0 life loses; an empty deck deals fatigue damage.
import { CARD_BY_ID, SUITS, buildDeck, hasAbility } from "./cards.js";
import { cardArt, heroArt } from "./art.js";
import { sounds, toggleMute } from "./audio.js";

const LANES = 3;
const START_LIFE = 30;
const MAX_ENERGY = 8;
const HAND_LIMIT = 6;
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

// A small seeded RNG so ?seed= gives the same shuffle every time (the
// screenshot scenes rely on it); unseeded games seed from the clock.
function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
let rng = makeRng(Number(params.get("seed")) || Date.now() % 2147483647);

const $ = (id) => document.getElementById(id);
const els = {
  foeHero: $("foe-hero"), youHero: $("you-hero"),
  foeLanes: $("foe-lanes"), youLanes: $("you-lanes"),
  foeHand: $("foe-hand"), youHand: $("you-hand"),
  banner: $("banner"), log: $("log"), energy: $("energy"),
  combo: $("combo"), history: $("history"),
  endTurn: $("end-turn"), overlay: $("overlay"), overlayCard: $("overlay-card"),
  floaters: $("floaters"),
};

const DIFFICULTIES = {
  calm: { label: "Calm", foeLife: 26, foeEnergyBonus: 0, blurb: "The warden naps between tides" },
  storm: { label: "Storm", foeLife: 30, foeEnergyBonus: 0, blurb: "A fair duel under a full moon" },
  tempest: { label: "Tempest", foeLife: 34, foeEnergyBonus: 1, blurb: "The warden rides the storm surge" },
};

// The campaign: three wardens guard the harbour. All are open from the
// start; each favours two suits and fires a hero power every third round.
const WARDENS = {
  tide: {
    name: "The Tide Warden", title: "Keeper of the Ninth Wave",
    portrait: "warden", suit: "tide", favoured: ["tide", "reef"],
    power: "Ninth Wave", powerText: "Every 3rd round, draws an extra card.",
    intro: "The Tide Warden guards the Ninth Wave, and the moon only opens the harbour to a duelist who can beat them at cards.",
  },
  oracle: {
    name: "The Frost Oracle", title: "Seer of the Frozen Star",
    portrait: "oracle", suit: "star", favoured: ["star", "moon"],
    power: "Frozen Prophecy", powerText: "Every 3rd round, freezes your strongest ready creature.",
    intro: "The Frost Oracle has already seen this duel in the ice — every card you will play, every mistake. Prove the prophecy wrong.",
  },
  queen: {
    name: "The Drowned Queen", title: "Sovereign of the Sunken Court",
    portrait: "queen", suit: "reef", favoured: ["reef", "moon"],
    power: "Sunken Court", powerText: "Every 3rd round, mends 3 and crowns a creature +1/+1.",
    intro: "Beneath the harbour, the Drowned Queen still holds court among the coral. Her subjects do not stay dead, and neither does she.",
  },
};

// Relics: draft one of three before each duel. A small passive that bends
// the whole game around it.
const RELICS = [
  { id: "moon-pearl", name: "Moon Pearl", motif: "moon", text: "Begin with +4 life (34 total)." },
  { id: "tide-charm", name: "Tide Charm", motif: "wave", text: "The first card you play each turn costs 1 less moonlight." },
  { id: "star-compass", name: "Star Compass", motif: "star", text: "Begin the duel with an extra card in hand." },
  { id: "reef-heart", name: "Reef Heart", motif: "coral", text: "Creatures you play enter with +1 health." },
  { id: "gilded-net", name: "Gilded Net", motif: "anchor", text: "Gain +1 moonlight at the start of each of your turns." },
  { id: "echo-shell", name: "Echo Shell", motif: "shell", text: "Your Tide Surges trigger twice as strong." },
];

let game = null;
let selected = -1; // index into your hand, or -1
let busy = false; // true while the foe is acting / animations resolve
let difficulty = "storm";
let wardenKey = "tide";

function newPlayer(name, title, portrait, suit, life, favoured = []) {
  const deck = buildDeck(favoured);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {
    name, title, portrait, suit, life, maxLife: life,
    deck, hand: [], board: [null, null, null],
    energy: 0, maxEnergy: 0, fatigue: 0,
    suitsThisTurn: [], surgedSuits: [], discountUsed: false,
  };
}

function makeGame(relicId = null) {
  const diff = DIFFICULTIES[difficulty];
  const warden = WARDENS[wardenKey];
  const relic = RELICS.find((r) => r.id === relicId) ?? null;
  game = {
    you: newPlayer("You", "Moonlit Duelist", "duelist", "moon",
      START_LIFE + (relic?.id === "moon-pearl" ? 4 : 0)),
    foe: newPlayer(warden.name, warden.title, warden.portrait, warden.suit,
      diff.foeLife, warden.favoured),
    round: 0, turn: "you", over: false, winner: null,
    foeEnergyBonus: diff.foeEnergyBonus, warden, relic,
    stats: { surges: 0, cardsPlayed: 0 },
    log: "The moon rises. <b>Your move.</b>", history: [],
  };
  selected = -1;
  busy = false;
  const opening = relic?.id === "star-compass" ? 5 : 4;
  for (let i = 0; i < opening; i++) drawCard(game.you, true);
  for (let i = 0; i < 4; i++) drawCard(game.foe, true);
  beginTurn("you");
  render();
}

function startGame(relicId = null) {
  hideOverlay();
  makeGame(relicId);
  if (game.relic) {
    setLog(`You carry the <b>${game.relic.name}</b> into the duel. <b>Your move.</b>`);
    render();
  }
}

function drawCard(player, silent = false) {
  if (player.deck.length === 0) {
    player.fatigue += 1;
    damageHero(player, player.fatigue, "fatigue");
    if (!silent) setLog(`<b>${player.name}</b> ${player.name === "You" ? "have" : "has"} no cards left — fatigue bites for ${player.fatigue}.`);
    return null;
  }
  const id = player.deck.pop();
  if (player.hand.length >= HAND_LIMIT) {
    if (!silent) setLog(`<b>${player.name === "You" ? "Your" : player.name + "'s"}</b> hand is full; ${CARD_BY_ID[id].name} drifts away.`);
    return null;
  }
  player.hand.push(id);
  if (!silent && player === game.you) sounds.draw();
  return id;
}

function beginTurn(who) {
  game.turn = who;
  const player = game[who];
  if (who === "you") game.round += 1;
  const bonus = who === "foe" ? game.foeEnergyBonus : 0;
  player.maxEnergy = Math.min(MAX_ENERGY, game.round + bonus);
  player.energy = player.maxEnergy;
  if (who === "you" && game.relic?.id === "gilded-net") player.energy += 1;
  player.suitsThisTurn = [];
  player.surgedSuits = [];
  player.discountUsed = false;
  for (const creature of player.board) {
    if (creature) {
      creature.ready = !creature.frozen;
      creature.frozen = false;
    }
  }
  drawCard(player);
  if (game.over) return;
  if (who === "foe" && game.round % 3 === 0) wardenPower();
  if (game.over) return;
  if (who === "you") {
    els.banner.textContent = `Round ${game.round} — your move`;
    sounds.turn();
  } else {
    els.banner.textContent = `${game.warden.name} stirs…`;
  }
}

// The warden's hero power fires at the start of their turn every 3rd round.
function wardenPower() {
  const foe = game.foe;
  const you = game.you;
  floater(game.warden.power.toUpperCase(), els.foeHero, "info");
  if (wardenKey === "tide") {
    setLog(`<b>${game.warden.power}!</b> ${foe.name} draws an extra card from the deep.`);
    drawCard(foe, true);
  } else if (wardenKey === "oracle") {
    const ready = you.board
      .map((creature, lane) => ({ creature, lane }))
      .filter(({ creature }) => creature && creature.ready)
      .sort((a, b) => b.creature.atk - a.creature.atk)[0];
    if (ready) {
      ready.creature.frozen = true;
      ready.creature.ready = false;
      sounds.freeze();
      setLog(`<b>${game.warden.power}!</b> ${CARD_BY_ID[ready.creature.id].name} is frozen by prophecy.`);
    } else {
      setLog(`<b>${game.warden.power}!</b> The prophecy finds nothing to freeze.`);
    }
  } else {
    healHero(foe, 3);
    const subject = foe.board.filter(Boolean).sort((a, b) => b.atk - a.atk)[0];
    if (subject) {
      subject.atk += 1;
      subject.hp += 1;
      subject.maxHp += 1;
      setLog(`<b>${game.warden.power}!</b> ${foe.name} mends 3 and crowns <b>${CARD_BY_ID[subject.id].name}</b> +1/+1.`);
    } else {
      setLog(`<b>${game.warden.power}!</b> ${foe.name} mends 3 beneath the waves.`);
    }
  }
}

// "You play" but "The Tide Warden plays": pick the verb form for the actor.
function does(player, verb) {
  return player.name === "You" ? verb : `${verb}s`;
}

function setLog(html) {
  game.log = html;
  els.log.innerHTML = html;
  game.history.unshift(html);
  game.history = game.history.slice(0, 24);
}

function floater(text, anchorEl, kind = "") {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const div = document.createElement("div");
  div.className = `floater ${kind}`;
  div.textContent = text;
  div.style.left = `${rect.left + rect.width / 2}px`;
  div.style.top = `${rect.top + rect.height / 3}px`;
  els.floaters.appendChild(div);
  setTimeout(() => div.remove(), 1100);
}

function damageHero(player, amount, source = "") {
  player.life -= amount;
  const heroEl = player === game.you ? els.youHero : els.foeHero;
  const card = heroEl.querySelector(".hero-card");
  if (card) {
    card.classList.remove("hurt");
    void card.offsetWidth;
    card.classList.add("hurt");
  }
  if (amount > 0) floater(`−${amount}`, heroEl);
  if (player.life <= 0 && !game.over) endGame(player === game.you ? "foe" : "you");
  return source;
}

function healHero(player, amount) {
  const healed = Math.min(amount, player.maxLife - player.life);
  player.life += healed;
  if (healed > 0) {
    floater(`+${healed}`, player === game.you ? els.youHero : els.foeHero, "heal");
    sounds.heal();
  }
  return healed;
}

function endGame(winner) {
  game.over = true;
  game.winner = winner;
  busy = true;
  els.banner.textContent = winner === "you" ? "Victory under the full moon!" : "The tide takes the table…";
  if (winner === "you") sounds.win(); else sounds.lose();
  render();
  setTimeout(() => showEnd(winner), SHOT ? 0 : 900);
}

// ---- playing cards -------------------------------------------------------

// The Tide Charm makes your first card each turn cost 1 less.
function effectiveCost(player, card) {
  const discount = player === game.you && game.relic?.id === "tide-charm"
    && !player.discountUsed ? 1 : 0;
  return Math.max(0, card.cost - discount);
}

function payCost(player, card) {
  const cost = effectiveCost(player, card);
  if (cost < card.cost) player.discountUsed = true;
  player.energy -= cost;
  return cost;
}

function canPlay(player, card) {
  if (effectiveCost(player, card) > player.energy) return false;
  if (card.kind === "creature") return player.board.some((slot) => slot === null);
  return true;
}

// Tide Surge: the second card of a suit in one turn wakes the harbour.
// Each suit surges differently; the Echo Shell doubles yours.
function maybeSurge(player, opponent, card) {
  const suit = card.suit;
  const already = player.suitsThisTurn.includes(suit);
  player.suitsThisTurn.push(suit);
  if (!already || player.surgedSuits.includes(suit) || game.over) return;
  player.surgedSuits.push(suit);
  const twice = player === game.you && game.relic?.id === "echo-shell" ? 2 : 1;
  if (player === game.you) game.stats.surges += 1;
  sounds.spell();
  floater("TIDE SURGE!", player === game.you ? els.youHero : els.foeHero, "info");
  const label = `<b>Tide Surge (${SUITS[suit].label})!</b>`;
  if (suit === "tide") {
    setLog(`${label} A wave slaps <b>${opponent.name}</b> for ${twice}.`);
    damageHero(opponent, twice);
  } else if (suit === "moon") {
    setLog(`${label} Moonlight mends <b>${player.name}</b> for ${2 * twice}.`);
    healHero(player, 2 * twice);
  } else if (suit === "star") {
    const target = opponent.board
      .map((creature, lane) => ({ creature, lane }))
      .filter(({ creature }) => creature)
      .sort((a, b) => b.creature.atk - a.creature.atk)[0];
    if (target) {
      setLog(`${label} A star shard strikes <b>${CARD_BY_ID[target.creature.id].name}</b> for ${twice}.`);
      hurtCreature(opponent, target.lane, twice);
    } else {
      setLog(`${label} A star shard strikes <b>${opponent.name}</b> for ${twice}.`);
      damageHero(opponent, twice);
    }
  } else {
    const ally = player.board.filter(Boolean).sort((a, b) => b.atk - a.atk)[0];
    if (ally) {
      ally.atk += twice;
      ally.hp += twice;
      ally.maxHp += twice;
      setLog(`${label} Coral grows over <b>${CARD_BY_ID[ally.id].name}</b>: +${twice}/+${twice}.`);
    } else {
      setLog(`${label} The reef mends <b>${player.name}</b> for ${2 * twice} instead.`);
      healHero(player, 2 * twice);
    }
  }
}

function playCreature(player, opponent, handIndex, lane) {
  const id = player.hand[handIndex];
  const card = CARD_BY_ID[id];
  player.hand.splice(handIndex, 1);
  payCost(player, card);
  if (player === game.you) game.stats.cardsPlayed += 1;
  const bonusHp = player === game.you && game.relic?.id === "reef-heart" ? 1 : 0;
  const creature = {
    id, atk: card.atk, hp: card.hp + bonusHp, maxHp: card.hp + bonusHp,
    ready: hasAbility(card, "swift"), frozen: false, justPlayed: true,
    aegis: hasAbility(card, "aegis"),
  };
  player.board[lane] = creature;
  sounds.play();
  setLog(`<b>${player.name}</b> ${does(player, "play")} <b>${card.name}</b> (${creature.atk}/${creature.hp}) in the ${laneName(lane)} lane.`);
  if (hasAbility(card, "draw")) drawCard(player);
  if (hasAbility(card, "mend")) healHero(player, card.id === "crescent-stag" ? 3 : 2);
  if (hasAbility(card, "rally")) {
    let rallied = 0;
    player.board.forEach((ally, i) => {
      if (ally && i !== lane) { ally.atk += 1; rallied += 1; }
    });
    if (rallied) setLog(`<b>${card.name}</b> rallies the line: ${rallied} ${rallied === 1 ? "ally gains" : "allies gain"} +1 attack.`);
  }
  if (hasAbility(card, "frost") && opponent.board[lane]) {
    opponent.board[lane].frozen = true;
    opponent.board[lane].ready = false;
    sounds.freeze();
    setLog(`<b>${card.name}</b> freezes <b>${CARD_BY_ID[opponent.board[lane].id].name}</b> solid.`);
  }
  maybeSurge(player, opponent, card);
  render();
}

function playSpell(player, opponent, handIndex) {
  const id = player.hand[handIndex];
  const card = CARD_BY_ID[id];
  player.hand.splice(handIndex, 1);
  payCost(player, card);
  if (player === game.you) game.stats.cardsPlayed += 1;
  sounds.spell();
  const enemyCreatures = opponent.board
    .map((creature, lane) => ({ creature, lane }))
    .filter((entry) => entry.creature);
  const strongest = [...enemyCreatures].sort((a, b) => b.creature.atk - a.creature.atk)[0];

  switch (card.effect) {
    case "heal6":
      setLog(`<b>${player.name}</b> ${does(player, "cast")} <b>Full Moon</b> and mends ${healHero(player, 6)} life.`);
      break;
    case "beam":
      if (strongest && strongest.creature.hp <= 4) {
        setLog(`<b>${player.name}</b>'s <b>Moonbeam</b> shatters <b>${CARD_BY_ID[strongest.creature.id].name}</b>.`);
        hurtCreature(opponent, strongest.lane, 4);
      } else {
        setLog(`<b>${player.name}</b>'s <b>Moonbeam</b> strikes the enemy hero for 3.`);
        sounds.hurt();
        damageHero(opponent, 3);
      }
      break;
    case "meteor":
      setLog(`<b>${player.name}</b> ${does(player, "call")} a <b>Falling Star</b> — 3 damage to every enemy creature!`);
      for (const { lane } of [...enemyCreatures]) hurtCreature(opponent, lane, 3);
      break;
    case "freezeAll":
      setLog(`<b>${player.name}</b> ${does(player, "whisper")} a <b>Winter Wish</b>; the enemy board freezes.`);
      sounds.freeze();
      for (const { creature } of enemyCreatures) { creature.frozen = true; creature.ready = false; }
      break;
    case "draw2":
      setLog(`<b>${player.name}</b> ${does(player, "ride")} the <b>Spring Tide</b> and draws two cards.`);
      drawCard(player); drawCard(player);
      break;
    case "undertow":
      if (strongest) {
        setLog(`The <b>Undertow</b> drags <b>${CARD_BY_ID[strongest.creature.id].name}</b> under for 4.`);
        hurtCreature(opponent, strongest.lane, 4);
      } else {
        setLog(`The <b>Undertow</b> pulls at the enemy hero for 2.`);
        damageHero(opponent, 2);
      }
      break;
    case "riptide":
      if (strongest) {
        const name = CARD_BY_ID[strongest.creature.id].name;
        opponent.board[strongest.lane] = null;
        if (opponent.hand.length < HAND_LIMIT) opponent.hand.push(strongest.creature.id);
        setLog(`The <b>Riptide</b> sweeps <b>${name}</b> back to ${opponent.name === "You" ? "your" : "their"} hand.`);
      } else {
        setLog(`The <b>Riptide</b> slaps the enemy hero for 2.`);
        damageHero(opponent, 2);
      }
      break;
    case "blessing": {
      const allies = player.board.filter(Boolean);
      allies.forEach((ally) => { ally.atk += 1; ally.hp += 1; ally.maxHp += 1; });
      setLog(`A <b>Crescent Blessing</b> settles over ${player.name === "You" ? "your" : "their"} line: ${allies.length} creature${allies.length === 1 ? "" : "s"} +1/+1.`);
      break;
    }
    case "supernova":
      if (strongest) {
        setLog(`<b>Supernova!</b> ${CARD_BY_ID[strongest.creature.id].name} takes 5 and the enemy hero 2.`);
        hurtCreature(opponent, strongest.lane, 5);
        if (!game.over) damageHero(opponent, 2);
      } else {
        setLog(`<b>Supernova!</b> The blast catches the enemy hero for 4.`);
        damageHero(opponent, 4);
      }
      break;
    case "bloom": {
      player.board.forEach((ally) => {
        if (ally) ally.hp = Math.min(ally.maxHp, ally.hp + 3);
      });
      setLog(`<b>Coral Bloom</b>: ${player.name === "You" ? "your" : "their"} creatures heal 3 and ${player.name} mends ${healHero(player, 3)}.`);
      break;
    }
  }
  maybeSurge(player, opponent, card);
  render();
}

// Returns true if damage actually landed (an Aegis shield eats the first hit).
function hurtCreature(owner, lane, amount) {
  const creature = owner.board[lane];
  if (!creature || amount <= 0) return false;
  const laneEl = (owner === game.you ? els.youLanes : els.foeLanes).children[lane];
  if (creature.aegis) {
    creature.aegis = false;
    floater("AEGIS", laneEl, "info");
    setLog(`<b>${CARD_BY_ID[creature.id].name}</b>'s aegis shatters, and the blow is spent.`);
    return false;
  }
  creature.hp -= amount;
  floater(`−${amount}`, laneEl);
  sounds.hit();
  if (creature.hp <= 0) {
    const cardEl = laneEl?.querySelector(".card");
    if (cardEl) cardEl.classList.add("dying");
    owner.board[lane] = null;
    setLog(`<b>${CARD_BY_ID[creature.id].name}</b> dissolves into foam.`);
  }
  return true;
}

function laneName(lane) {
  return ["left", "centre", "right"][lane];
}

// ---- combat --------------------------------------------------------------

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, SHOT ? 0 : ms));

async function resolveAttacks(attacker, defender) {
  for (let lane = 0; lane < LANES; lane++) {
    if (game.over) return;
    const creature = attacker.board[lane];
    if (!creature || !creature.ready || creature.frozen) continue;
    creature.ready = false;
    const card = CARD_BY_ID[creature.id];
    const laneEl = (attacker === game.you ? els.youLanes : els.foeLanes).children[lane];
    const cardEl = laneEl?.querySelector(".card");
    if (cardEl) cardEl.classList.add(attacker === game.you ? "lunge-up" : "lunge-down");
    await wait(300);

    const target = defender.board[lane];
    if (target) {
      const targetCard = CARD_BY_ID[target.id];
      const excess = creature.atk - target.hp;
      setLog(`<b>${card.name}</b> strikes <b>${targetCard.name}</b> for ${creature.atk}.`);
      const landed = hurtCreature(defender, lane, creature.atk);
      if (landed && hasAbility(card, "lifesteal") && !game.over) {
        setLog(`<b>${card.name}</b> drinks deep: ${attacker.name} mends ${healHero(attacker, creature.atk)}.`);
      }
      if (landed && hasAbility(card, "venom") && defender.board[lane]) {
        setLog(`<b>${card.name}</b>'s venom finishes <b>${targetCard.name}</b>.`);
        hurtCreature(defender, lane, 99);
      }
      if (hasAbility(card, "splash")) {
        for (const side of [lane - 1, lane + 1]) {
          if (defender.board[side]) hurtCreature(defender, side, 1);
        }
      }
      if (hasAbility(card, "pierce") && excess > 0 && !game.over) {
        setLog(`<b>${card.name}</b> pierces through for ${excess} more.`);
        damageHero(defender, excess);
      }
      // Thorns: striking a bristling defender hurts.
      if (landed && hasAbility(targetCard, "thorns") && attacker.board[lane] && !game.over) {
        setLog(`<b>${targetCard.name}</b>'s thorns bite back for 2.`);
        hurtCreature(attacker, lane, 2);
      }
      // The defender strikes back if it survives.
      if (defender.board[lane] && attacker.board[lane] && !game.over) {
        const backLanded = hurtCreature(attacker, lane, target.atk);
        if (backLanded && hasAbility(targetCard, "lifesteal")) healHero(defender, target.atk);
        if (backLanded && hasAbility(targetCard, "venom") && attacker.board[lane]) {
          setLog(`<b>${targetCard.name}</b>'s venom finishes <b>${card.name}</b>.`);
          hurtCreature(attacker, lane, 99);
        }
        if (backLanded && hasAbility(card, "thorns") && defender.board[lane]) {
          hurtCreature(defender, lane, 2);
        }
      }
    } else {
      setLog(`<b>${card.name}</b> crashes into <b>${defender.name}</b> for ${creature.atk}!`);
      sounds.hurt();
      damageHero(defender, creature.atk);
      if (hasAbility(card, "lifesteal") && !game.over) healHero(attacker, creature.atk);
    }
    render();
    await wait(420);
  }
}

// ---- the warden's brain --------------------------------------------------
// Greedy but not foolish: it values board presence and surge setups,
// removes your biggest threat with spells, heals when low, and prefers
// lanes where Guard, Thorns and Venom do the most work.
function foeTakeTurn() {
  const foe = game.foe;
  const you = game.you;
  let guard = 0;
  while (!game.over && guard++ < 12) {
    const playable = foe.hand
      .map((id, index) => ({ card: CARD_BY_ID[id], index }))
      .filter(({ card }) => canPlay(foe, card))
      .sort((a, b) => scoreFoeCard(b.card) - scoreFoeCard(a.card));
    if (playable.length === 0) break;
    const { card, index } = playable[0];
    if (card.kind === "spell") {
      if (!foeSpellWorthIt(card)) {
        const next = playable.find((entry) => entry.card.kind === "creature");
        if (!next) break;
        playCreature(foe, you, next.index, foeChooseLane(next.card));
      } else {
        playSpell(foe, you, index);
      }
    } else {
      playCreature(foe, you, index, foeChooseLane(card));
    }
  }
}

function scoreFoeCard(card) {
  let score = card.kind === "spell" ? card.cost + 2.5 : card.atk + card.hp;
  if (hasAbility(card, "guard")) score += 1.5;
  if (hasAbility(card, "swift")) score += 1;
  if (hasAbility(card, "frost")) score += 1.5;
  if (hasAbility(card, "venom")) score += 2;
  if (hasAbility(card, "aegis")) score += 1.5;
  if (hasAbility(card, "rally")) score += game.foe.board.filter(Boolean).length;
  if (hasAbility(card, "lifesteal")) score += 1;
  if (hasAbility(card, "thorns")) score += 1;
  // Chasing a Tide Surge is worth a little extra.
  if (game.foe.suitsThisTurn.includes(card.suit)
    && !game.foe.surgedSuits.includes(card.suit)) score += 1.5;
  return score;
}

function foeSpellWorthIt(card) {
  const foe = game.foe;
  const yourCreatures = game.you.board.filter(Boolean);
  const foeCreatures = foe.board.filter(Boolean);
  switch (card.effect) {
    case "heal6": return foe.life <= foe.maxLife - 5;
    case "meteor": return yourCreatures.length >= 2;
    case "freezeAll": return yourCreatures.some((c) => c.ready && c.atk >= 3);
    case "undertow": return yourCreatures.some((c) => c.atk >= 4 || c.hp <= 4);
    case "riptide": return yourCreatures.some((c) => c.atk >= 5);
    case "blessing": return foeCreatures.length >= 2;
    case "supernova": return yourCreatures.some((c) => c.atk >= 4);
    case "bloom": return foeCreatures.some((c) => c.hp < c.maxHp) || foe.life <= foe.maxLife - 3;
    case "beam": return true;
    case "draw2": return foe.hand.length <= 4;
    default: return true;
  }
}

function foeChooseLane(card) {
  const foe = game.foe;
  const you = game.you;
  const empty = [0, 1, 2].filter((lane) => !foe.board[lane]);
  if (hasAbility(card, "frost") || hasAbility(card, "venom")) {
    const target = empty
      .filter((lane) => you.board[lane])
      .sort((a, b) => you.board[b].atk - you.board[a].atk)[0];
    if (target !== undefined && you.board[target].atk >= 3) return target;
  }
  if (hasAbility(card, "guard") || hasAbility(card, "thorns") || hasAbility(card, "aegis")) {
    const threatened = empty
      .filter((lane) => you.board[lane] && you.board[lane].ready)
      .sort((a, b) => you.board[b].atk - you.board[a].atk)[0];
    if (threatened !== undefined) return threatened;
  }
  const open = empty.find((lane) => !you.board[lane]);
  return open !== undefined ? open : empty[0];
}

// ---- turn flow -----------------------------------------------------------

async function endYourTurn() {
  if (busy || game.over || game.turn !== "you") return;
  busy = true;
  selected = -1;
  render();
  await resolveAttacks(game.you, game.foe);
  if (game.over) return;
  beginTurn("foe");
  render();
  await wait(650);
  foeTakeTurn();
  render();
  await wait(500);
  await resolveAttacks(game.foe, game.you);
  if (game.over) return;
  beginTurn("you");
  busy = false;
  setLog(`Round ${game.round}. The moon is yours — <b>play a card or end your turn</b>.`);
  render();
}

// ---- rendering -----------------------------------------------------------

const ABILITY_TAGS = [
  ["guard", "GUARD"], ["venom", "VENOM"], ["thorns", "THORNS"],
  ["lifesteal", "DRAIN"], ["rally", "RALLY"],
];

function cardHtml(card, creature = null) {
  const suit = SUITS[card.suit];
  const atk = creature ? creature.atk : card.atk;
  const hp = creature ? creature.hp : card.hp;
  const damaged = creature && creature.hp < creature.maxHp;
  const tags = ABILITY_TAGS
    .filter(([ability]) => hasAbility(card, ability))
    .map(([, label]) => `<span class="ability-tag">${label}</span>`).join("");
  const aegisUp = creature ? creature.aegis : hasAbility(card, "aegis");
  return `
    <div class="card-cost" title="Costs ${card.cost} moonlight">${card.cost}</div>
    <div class="card-suit" title="${suit.label} suit">${suit.symbol}</div>
    ${creature?.frozen ? '<div class="frozen-tag">FROZEN</div>' : ""}
    ${aegisUp ? '<div class="aegis-tag" title="Aegis: prevents the first damage">AEGIS</div>' : ""}
    <div class="card-art">${cardArt(card)}</div>
    <div class="card-name">${card.name}</div>
    ${tags ? `<div class="card-tags">${tags}</div>` : ""}
    <div class="card-text">${card.text}</div>
    ${card.kind === "creature" ? `
      <div class="card-stats">
        <span class="stat atk" title="Attack">⚔ ${atk}</span>
        <span class="stat hp ${damaged ? "damaged" : ""}" title="Health">♥ ${hp}</span>
      </div>` : ""}`;
}

function heroHtml(player, isFoe) {
  const pct = Math.max(0, Math.round((player.life / player.maxLife) * 100));
  const powerLine = isFoe
    ? `<div class="hero-power" title="${game.warden.powerText}">✦ ${game.warden.power} · every 3rd round</div>`
    : game.relic
      ? `<div class="hero-power relic" title="${game.relic.text}">❖ Relic: ${game.relic.name}</div>`
      : "";
  return `
    <div class="hero-card ${isFoe ? "foe" : ""}">
      <div class="hero-face">${heroArt(player.portrait, player.suit)}</div>
      <div class="hero-name">${player.name}</div>
      <div class="hero-title">${player.title}</div>
      <div class="hp-bar"><div class="hp-fill" style="width:${pct}%"></div></div>
      <div class="hp-text"><span class="heart">♥</span> ${Math.max(0, player.life)} / ${player.maxLife} life</div>
      <div class="hero-meta">Deck ${player.deck.length} · Hand ${player.hand.length}</div>
      ${powerLine}
    </div>`;
}

function renderLanes(container, player, isYours) {
  container.innerHTML = "";
  for (let lane = 0; lane < LANES; lane++) {
    const div = document.createElement("div");
    const creature = player.board[lane];
    div.className = "lane" + (creature ? " filled" : "");
    const selectedCard = selected >= 0 ? CARD_BY_ID[game.you.hand[selected]] : null;
    if (isYours && !creature && selectedCard?.kind === "creature" && !busy && !game.over) {
      div.classList.add("playable");
      div.title = `Play ${selectedCard.name} here (${laneName(lane)} lane)`;
      div.addEventListener("click", () => {
        const index = selected;
        selected = -1;
        playCreature(game.you, game.foe, index, lane);
      });
    }
    if (creature) {
      const card = CARD_BY_ID[creature.id];
      const cardEl = document.createElement("div");
      cardEl.className = `card suit-${card.suit} on-board ${creature.ready && !creature.frozen ? "ready" : ""} ${creature.justPlayed ? "dealt" : ""}`;
      cardEl.innerHTML = cardHtml(card, creature);
      div.appendChild(cardEl);
      creature.justPlayed = false;
    } else {
      div.innerHTML = `<span class="lane-label">${laneName(lane)}<br>lane</span>`;
    }
    container.appendChild(div);
  }
}

function renderHand() {
  els.youHand.innerHTML = "";
  game.you.hand.forEach((id, index) => {
    const card = CARD_BY_ID[id];
    const div = document.createElement("div");
    const affordable = effectiveCost(game.you, card) <= game.you.energy && !busy && !game.over;
    const surgeReady = game.you.suitsThisTurn.includes(card.suit)
      && !game.you.surgedSuits.includes(card.suit);
    div.className = `card suit-${card.suit} ${card.kind === "spell" ? "spell" : ""} ${index === selected ? "selected" : ""} ${affordable ? "" : "unaffordable"} ${surgeReady ? "surge-ready" : ""}`;
    div.innerHTML = cardHtml(card)
      + (surgeReady ? '<div class="surge-tag">SURGE</div>' : "");
    div.title = affordable
      ? (card.kind === "spell" ? `Cast ${card.name}` : `Select ${card.name}, then choose a lane`)
        + (surgeReady ? ` — triggers a ${SUITS[card.suit].label} Tide Surge!` : "")
      : `Needs ${effectiveCost(game.you, card)} moonlight`;
    div.addEventListener("click", () => onHandCard(index));
    els.youHand.appendChild(div);
  });
  if (game.you.hand.length === 0) {
    els.youHand.innerHTML = '<span class="lane-label" style="color:var(--muted)">Your hand is empty — end your turn to draw.</span>';
  }
  els.foeHand.innerHTML = game.foe.hand.map(() => '<div class="card-back">☾</div>').join("");
}

function onHandCard(index) {
  if (busy || game.over || game.turn !== "you") return;
  const card = CARD_BY_ID[game.you.hand[index]];
  if (effectiveCost(game.you, card) > game.you.energy) {
    setLog(`<b>${card.name}</b> needs ${effectiveCost(game.you, card)} moonlight — you have ${game.you.energy}.`);
    render();
    return;
  }
  if (card.kind === "spell") {
    selected = -1;
    playSpell(game.you, game.foe, index);
    return;
  }
  if (!game.you.board.some((slot) => slot === null)) {
    setLog("All three lanes are full — your creatures must fight first.");
    render();
    return;
  }
  selected = selected === index ? -1 : index;
  if (selected >= 0) setLog(`<b>${card.name}</b> chosen — now pick a glowing lane (Q, W or E).`);
  render();
}

function renderEnergy() {
  const { energy, maxEnergy } = game.you;
  let orbs = `<span class="energy-label">☾ Moonlight ${energy}/${maxEnergy}</span>`;
  for (let i = 0; i < Math.max(maxEnergy, energy); i++) {
    orbs += `<span class="orb ${i < energy ? "" : "spent"}"></span>`;
  }
  els.energy.innerHTML = orbs;
}

// The combo strip: which suits you have played this turn, and what a
// second card of each suit would surge for.
function renderCombo() {
  const played = game.you.suitsThisTurn;
  const chips = Object.entries(SUITS).map(([key, suit]) => {
    const count = played.filter((s) => s === key).length;
    const surged = game.you.surgedSuits.includes(key);
    const state = surged ? "surged" : count === 1 ? "primed" : "";
    const note = surged ? "surged!" : count === 1 ? "next = SURGE" : "";
    return `<span class="combo-chip suit-${key} ${state}" title="${suit.label} surge: ${suit.surge}">
      ${suit.symbol} ${suit.label}${count ? ` ×${count}` : ""} <small>${note}</small></span>`;
  }).join("");
  els.combo.innerHTML = `<span class="combo-label">Tide Surge</span>${chips}`;
}

function renderHistory() {
  els.history.innerHTML = game.history.slice(1, 4)
    .map((entry) => `<div class="history-line">${entry}</div>`).join("");
}

function render() {
  if (!game) return;
  els.foeHero.innerHTML = heroHtml(game.foe, true);
  els.youHero.innerHTML = heroHtml(game.you, false);
  renderLanes(els.foeLanes, game.foe, false);
  renderLanes(els.youLanes, game.you, true);
  renderHand();
  renderEnergy();
  renderCombo();
  renderHistory();
  els.log.innerHTML = game.log;
  els.endTurn.disabled = busy || game.over || game.turn !== "you";
  els.endTurn.textContent = game.over ? "Duel over" : busy ? "Warden's turn…" : "End turn ⏎";
}

// ---- overlays ------------------------------------------------------------

function showOverlay(html) {
  els.overlayCard.innerHTML = html;
  els.overlay.hidden = false;
}

function hideOverlay() {
  els.overlay.hidden = true;
}

function fanHtml() {
  const picks = ["abyss-whale", "eclipse-bat", "nova-drake", "pearl-guardian"];
  return `<div class="fan">${picks.map((id) => {
    const card = CARD_BY_ID[id];
    return `<div class="card suit-${card.suit}">${cardHtml(card)}</div>`;
  }).join("")}</div>`;
}

function showTitle() {
  const warden = WARDENS[wardenKey];
  showOverlay(`
    <div class="big-moon">☾</div>
    <h2>Moonlit Tide Duels</h2>
    <p>${warden.intro} Three lanes, four suits, thirty life each — and a
    second card of the same suit wakes a <b>Tide Surge</b>.</p>
    <div class="warden-row">
      ${Object.entries(WARDENS).map(([key, w]) => `
        <button class="warden-btn ${key === wardenKey ? "chosen" : ""}" data-warden="${key}" type="button">
          <span class="warden-face">${heroArt(w.portrait, w.suit)}</span>
          <b>${w.name}</b>
          <small>${w.favoured.map((s) => SUITS[s].label).join(" + ")} · ${w.power}</small>
          <small>${w.powerText}</small>
        </button>`).join("")}
    </div>
    <div class="difficulty">
      ${Object.entries(DIFFICULTIES).map(([key, diff]) => `
        <button class="diff-btn ${key === difficulty ? "chosen" : ""}" data-diff="${key}" type="button">
          ${diff.label}<small>${diff.blurb}</small>
        </button>`).join("")}
    </div>
    <button class="primary-btn" id="start-btn" type="button">Choose a relic &amp; duel</button>
    <p style="font-size:13px;color:var(--muted)">Click a card, then a lane. Enter ends your turn; your creatures then attack.</p>
  `);
  els.overlayCard.querySelectorAll(".warden-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      wardenKey = btn.dataset.warden;
      showTitle();
    });
  });
  els.overlayCard.querySelectorAll(".diff-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      difficulty = btn.dataset.diff;
      showTitle();
    });
  });
  $("start-btn").addEventListener("click", showRelicDraft);
}

// Draft one of three relics, drawn fresh each duel.
function showRelicDraft() {
  const pool = [...RELICS];
  const picks = [];
  while (picks.length < 3) {
    picks.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  showOverlay(`
    <div class="big-moon">❖</div>
    <h2>Choose your relic</h2>
    <p>The harbour lends you one treasure for this duel against
    <b>${WARDENS[wardenKey].name}</b>. Choose well — it bends every turn.</p>
    <div class="relic-row">
      ${picks.map((relic) => `
        <button class="relic-btn" data-relic="${relic.id}" type="button">
          <span class="relic-art">${cardArt({ id: relic.id, name: relic.name, suit: "moon", motif: relic.motif })}</span>
          <b>${relic.name}</b>
          <small>${relic.text}</small>
        </button>`).join("")}
    </div>
    <p style="font-size:13px;color:var(--muted)">Keys 1–3 also choose. No relic is a wrong answer; some are merely righter.</p>
  `);
  els.overlayCard.querySelectorAll(".relic-btn").forEach((btn) => {
    btn.addEventListener("click", () => startGame(btn.dataset.relic));
  });
}

function showHelp() {
  showOverlay(`
    <div class="big-moon">☾</div>
    <h2>How to play</h2>
    <ul class="rules-list">
      <li><b>Goal:</b> bring the warden from 30 life to 0 before they do the same to you. Three wardens guard the harbour, each with favoured suits and a hero power every 3rd round.</li>
      <li><b>Relic draft:</b> before each duel, pick 1 of 3 relics — a passive treasure that bends the whole game.</li>
      <li><b>Moonlight ☾</b> pays for cards. It refills each turn and grows by 1 per round, up to 8.</li>
      <li><b>Creatures</b> go into one of three lanes. At the end of your turn each ready creature attacks the creature opposite it — or the enemy hero if that lane is open. Defenders strike back.</li>
      <li><b>Tide Surge:</b> play a second card of the same suit in one turn to trigger its surge — Tide slaps the hero, Moon mends, Star shards their strongest creature, Reef grows an ally. The strip under the banner tracks your suits.</li>
      <li><b>Abilities:</b> Swift strikes at once, Guard walls a lane, Pierce spills to the hero, Splash singes neighbours, Frost freezes, Venom destroys what it wounds, Aegis blocks the first hit, Thorns bites attackers, Lifesteal mends you, Rally raises allies.</li>
      <li><b>Spells</b> (gold border) resolve at once: mend, freeze, draw, bounce, bless, or call down a supernova.</li>
      <li>You draw a card each turn. An empty deck means fatigue damage that grows every draw.</li>
      <li>Keys: <b>1–6</b> pick a card, <b>Q W E</b> choose a lane, <b>Enter</b> ends the turn, <b>R</b> restarts, <b>M</b> mutes.</li>
    </ul>
    <button class="primary-btn" id="help-close" type="button">Back to the duel</button>
  `);
  $("help-close").addEventListener("click", () => (game && !game.over ? hideOverlay() : showTitle()));
}

function showEnd(winner) {
  const won = winner === "you";
  showOverlay(`
    <div class="big-moon">${won ? "☾" : "●"}</div>
    <h2>${won ? "The harbour opens!" : "The tide wins tonight"}</h2>
    <p>${won
      ? `${game.warden.name} bows beneath the full moon and the harbour parts before you. Every lantern lights at once — two more wardens still wait in the dark.`
      : `${game.warden.name} gathers your cards like shells after a storm. The moon, kind as ever, offers another night and another relic.`}</p>
    <p class="final-score">Rounds: ${game.round} · Your life: ${Math.max(0, game.you.life)} ·
    ${game.warden.name}: ${Math.max(0, game.foe.life)} · Tide Surges: ${game.stats.surges} ·
    Cards played: ${game.stats.cardsPlayed}${game.relic ? ` · Relic: ${game.relic.name}` : ""}</p>
    ${fanHtml()}
    <button class="primary-btn" id="again-btn" type="button">Duel again</button>
  `);
  $("again-btn").addEventListener("click", showTitle);
}

// ---- screenshot scenes ---------------------------------------------------
// ?shot=title|battle|win|loss stages a real game state through the same
// render path a player sees, so screenshots are honest renders of the game.
function stageShot(name) {
  makeGame("echo-shell");
  if (name === "title") {
    showTitle();
    return;
  }
  const place = (player, lane, id, hp, ready = true, frozen = false) => {
    const card = CARD_BY_ID[id];
    player.board[lane] = {
      id, atk: card.atk, hp, maxHp: card.hp, ready, frozen,
      justPlayed: false, aegis: hasAbility(card, "aegis"),
    };
  };
  game.round = 5;
  game.you.life = 22;
  game.foe.life = 18;
  game.you.maxEnergy = 5;
  game.you.energy = 4;
  game.you.hand = ["storm-eel", "crescent-blessing", "void-wolf", "falling-star"];
  game.foe.hand = ["brine-knight", "winter-wish", "tide-fox"];
  place(game.you, 0, "brambleback", 4);
  place(game.you, 1, "eclipse-bat", 3);
  place(game.foe, 0, "pearl-guardian", 6);
  place(game.foe, 1, "astral-golem", 7);
  place(game.foe, 2, "comet-cat", 2, false, true);
  // A surge already happened this turn; a Tide card would surge again.
  game.you.suitsThisTurn = ["moon", "moon", "tide"];
  game.you.surgedSuits = ["moon"];
  game.stats.surges = 1;
  game.stats.cardsPlayed = 9;
  els.banner.textContent = "Round 5 — your move";
  game.history = [
    "<b>Tide Surge (Moon)!</b> Moonlight mends <b>You</b> for 4 (Echo Shell).",
    "<b>Eclipse Bat</b> drinks deep: You mend 3.",
    "<b>Pearl Guardian</b>'s aegis shatters, and the blow is spent.",
    "<b>The Tide Warden</b> plays <b>Comet Cat</b> (4/2) in the right lane.",
  ];
  setLog("<b>Comet Cat</b> is frozen solid. Play <b>Storm Eel</b> to trigger a Tide Surge — <b>your move.</b>");
  selected = 0;
  if (name === "win") {
    game.foe.life = 0;
    game.you.life = 14;
    game.over = true;
    game.winner = "you";
    els.banner.textContent = "Victory under the full moon!";
    render();
    showEnd("you");
    return;
  }
  if (name === "loss") {
    game.you.life = 0;
    game.foe.life = 11;
    game.over = true;
    game.winner = "foe";
    els.banner.textContent = "The tide takes the table…";
    render();
    showEnd("foe");
    return;
  }
  render();
}

// ---- wiring --------------------------------------------------------------

els.endTurn.addEventListener("click", endYourTurn);
$("restart-btn").addEventListener("click", () => { showTitle(); });
$("help-btn").addEventListener("click", showHelp);
$("sound-btn").addEventListener("click", (event) => {
  const nowMuted = toggleMute();
  event.currentTarget.textContent = nowMuted ? "♪ Sound off" : "♪ Sound on";
});

document.addEventListener("keydown", (event) => {
  if (!els.overlay.hidden) {
    const relicBtns = els.overlayCard.querySelectorAll(".relic-btn");
    if (relicBtns.length && ["1", "2", "3"].includes(event.key)) {
      relicBtns[Number(event.key) - 1]?.click();
    } else if (event.key === "Enter") {
      const primary = els.overlayCard.querySelector(".primary-btn");
      if (primary) primary.click();
    }
    return;
  }
  if (!game || busy || game.over) return;
  const key = event.key.toLowerCase();
  if (key >= "1" && key <= "6") {
    const index = Number(key) - 1;
    if (index < game.you.hand.length) onHandCard(index);
  } else if (["q", "w", "e"].includes(key) && selected >= 0) {
    const lane = ["q", "w", "e"].indexOf(key);
    if (!game.you.board[lane]) {
      const index = selected;
      selected = -1;
      playCreature(game.you, game.foe, index, lane);
    }
  } else if (key === "enter" || key === " ") {
    event.preventDefault();
    endYourTurn();
  } else if (key === "r") {
    showTitle();
  } else if (key === "m") {
    $("sound-btn").click();
  }
});

if (SHOT) {
  stageShot(SHOT);
} else {
  // A quiet table behind the title screen.
  makeGame(null);
  els.banner.textContent = "The harbour at moonrise";
  render();
  showTitle();
}
