// Moonlit Tide Duels: a three-lane card battler against the Tide Warden.
//
// Rules in brief: each duelist has 30 life, a 40-card deck and three lanes.
// Moonlight (energy) starts at 1, grows by 1 each round up to 8, and refills
// every turn. Play creatures into empty lanes and cast spells; when you end
// your turn your creatures attack the creature opposite them, or the enemy
// hero if that lane is open. Creatures usually wait a turn before attacking;
// Swift ones strike at once. First hero to 0 life loses; an empty deck deals
// growing fatigue damage instead of a draw.
import { CARD_BY_ID, SUITS, buildDeck } from "./cards.js";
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
  endTurn: $("end-turn"), overlay: $("overlay"), overlayCard: $("overlay-card"),
  floaters: $("floaters"),
};

const DIFFICULTIES = {
  calm: { label: "Calm", foeLife: 26, foeEnergyBonus: 0, blurb: "The Warden naps between tides" },
  storm: { label: "Storm", foeLife: 30, foeEnergyBonus: 0, blurb: "A fair duel under a full moon" },
  tempest: { label: "Tempest", foeLife: 34, foeEnergyBonus: 1, blurb: "The Warden rides the storm surge" },
};

let game = null;
let selected = -1; // index into your hand, or -1
let busy = false; // true while the foe is acting / animations resolve
let difficulty = "storm";

function newPlayer(name, title, face, life) {
  const deck = buildDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return {
    name, title, face, life, maxLife: life,
    deck, hand: [], board: [null, null, null],
    energy: 0, maxEnergy: 0, fatigue: 0,
  };
}

function startGame() {
  const diff = DIFFICULTIES[difficulty];
  game = {
    you: newPlayer("You", "Moonlit Duelist", "🧑‍🎨", START_LIFE),
    foe: newPlayer("The Tide Warden", "Keeper of the Ninth Wave", "🧙‍♂️", diff.foeLife),
    round: 0, turn: "you", over: false, winner: null,
    foeEnergyBonus: diff.foeEnergyBonus,
    log: "The moon rises. <b>Your move.</b>",
  };
  selected = -1;
  busy = false;
  for (let i = 0; i < 4; i++) drawCard(game.you, true);
  for (let i = 0; i < 4; i++) drawCard(game.foe, true);
  beginTurn("you");
  hideOverlay();
  render();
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
  for (const creature of player.board) {
    if (creature) {
      creature.ready = !creature.frozen;
      creature.frozen = false;
    }
  }
  drawCard(player);
  if (game.over) return;
  if (who === "you") {
    els.banner.textContent = `Round ${game.round} — your move`;
    sounds.turn();
  } else {
    els.banner.textContent = "The Tide Warden stirs…";
  }
}

// "You play" but "The Tide Warden plays": pick the verb form for the actor.
function does(player, verb) {
  return player.name === "You" ? verb : `${verb}s`;
}

function setLog(html) {
  game.log = html;
  els.log.innerHTML = html;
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

function canPlay(player, card) {
  if (card.cost > player.energy) return false;
  if (card.kind === "creature") return player.board.some((slot) => slot === null);
  return true;
}

function playCreature(player, opponent, handIndex, lane) {
  const id = player.hand[handIndex];
  const card = CARD_BY_ID[id];
  player.hand.splice(handIndex, 1);
  player.energy -= card.cost;
  const creature = {
    id, atk: card.atk, hp: card.hp, maxHp: card.hp,
    ready: card.ability === "swift", frozen: false, justPlayed: true,
  };
  player.board[lane] = creature;
  sounds.play();
  setLog(`<b>${player.name}</b> ${does(player, "play")} <b>${card.name}</b> (${card.atk}/${card.hp}) in the ${laneName(lane)} lane.`);
  if (card.ability === "draw") drawCard(player);
  if (card.ability === "mend") healHero(player, card.id === "crescent-stag" ? 3 : 2);
  if (card.ability === "frost" && opponent.board[lane]) {
    opponent.board[lane].frozen = true;
    opponent.board[lane].ready = false;
    sounds.freeze();
    setLog(`<b>${card.name}</b> freezes <b>${CARD_BY_ID[opponent.board[lane].id].name}</b> solid.`);
  }
  render();
}

function playSpell(player, opponent, handIndex) {
  const id = player.hand[handIndex];
  const card = CARD_BY_ID[id];
  player.hand.splice(handIndex, 1);
  player.energy -= card.cost;
  sounds.spell();
  const enemyCreatures = opponent.board
    .map((creature, lane) => ({ creature, lane }))
    .filter((entry) => entry.creature);
  const strongest = enemyCreatures.sort((a, b) => b.creature.atk - a.creature.atk)[0];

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
  }
  render();
}

function hurtCreature(owner, lane, amount) {
  const creature = owner.board[lane];
  if (!creature) return;
  creature.hp -= amount;
  const laneEl = (owner === game.you ? els.youLanes : els.foeLanes).children[lane];
  floater(`−${amount}`, laneEl);
  sounds.hit();
  if (creature.hp <= 0) {
    const cardEl = laneEl?.querySelector(".card");
    if (cardEl) cardEl.classList.add("dying");
    owner.board[lane] = null;
    setLog(`<b>${CARD_BY_ID[creature.id].name}</b> dissolves into foam.`);
  }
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
      const excess = creature.atk - target.hp;
      setLog(`<b>${card.name}</b> strikes <b>${CARD_BY_ID[target.id].name}</b> for ${creature.atk}.`);
      hurtCreature(defender, lane, creature.atk);
      if (card.ability === "splash") {
        for (const side of [lane - 1, lane + 1]) {
          if (defender.board[side]) hurtCreature(defender, side, 1);
        }
      }
      if (card.ability === "pierce" && excess > 0 && !game.over) {
        setLog(`<b>${card.name}</b> pierces through for ${excess} more.`);
        damageHero(defender, excess);
      }
      // The defender strikes back if it survives.
      if (defender.board[lane] && attacker.board[lane]) {
        hurtCreature(attacker, lane, target.atk);
      }
    } else {
      setLog(`<b>${card.name}</b> crashes into <b>${defender.name}</b> for ${creature.atk}!`);
      sounds.hurt();
      damageHero(defender, creature.atk);
    }
    render();
    await wait(420);
  }
}

// ---- the Tide Warden's brain ---------------------------------------------
// Greedy but not foolish: it values board presence, removes your biggest
// threat with spells, heals when low, and prefers Guard lanes that block
// your ready attackers.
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
        // Hold the spell; try the next playable card instead.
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
  if (card.kind === "spell") return card.cost + 2.5;
  let score = card.atk + card.hp;
  if (card.ability === "guard") score += 1.5;
  if (card.ability === "swift") score += 1;
  if (card.ability === "frost") score += 1.5;
  return score;
}

function foeSpellWorthIt(card) {
  const foe = game.foe;
  const yourCreatures = game.you.board.filter(Boolean);
  switch (card.effect) {
    case "heal6": return foe.life <= foe.maxLife - 5;
    case "meteor": return yourCreatures.length >= 2;
    case "freezeAll": return yourCreatures.some((c) => c.ready && c.atk >= 3);
    case "undertow": return yourCreatures.some((c) => c.atk >= 4 || c.hp <= 4);
    case "beam": return true;
    case "draw2": return foe.hand.length <= 4;
    default: return true;
  }
}

function foeChooseLane(card) {
  const foe = game.foe;
  const you = game.you;
  const empty = [0, 1, 2].filter((lane) => !foe.board[lane]);
  if (card.ability === "frost") {
    const target = empty.find((lane) => you.board[lane] && you.board[lane].atk >= 3);
    if (target !== undefined) return target;
  }
  if (card.ability === "guard") {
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

function cardHtml(card, creature = null) {
  const suit = SUITS[card.suit];
  const atk = creature ? creature.atk : card.atk;
  const hp = creature ? creature.hp : card.hp;
  const damaged = creature && creature.hp < creature.maxHp;
  return `
    <div class="card-cost" title="Costs ${card.cost} moonlight">${card.cost}</div>
    <div class="card-suit" title="${suit.label} suit">${suit.symbol}</div>
    ${creature?.frozen ? '<div class="frozen-tag">FROZEN</div>' : ""}
    ${card.ability === "guard" ? '<div class="guard-tag">GUARD</div>' : ""}
    <div class="card-art">${card.art}</div>
    <div class="card-name">${card.name}</div>
    <div class="card-text">${card.text}</div>
    ${card.kind === "creature" ? `
      <div class="card-stats">
        <span class="stat atk" title="Attack">⚔ ${atk}</span>
        <span class="stat hp ${damaged ? "damaged" : ""}" title="Health">♥ ${hp}</span>
      </div>` : ""}`;
}

function heroHtml(player, isFoe) {
  const pct = Math.max(0, Math.round((player.life / player.maxLife) * 100));
  return `
    <div class="hero-card ${isFoe ? "foe" : ""}">
      <div class="hero-face">${player.face}</div>
      <div class="hero-name">${player.name}</div>
      <div class="hero-title">${player.title}</div>
      <div class="hp-bar"><div class="hp-fill" style="width:${pct}%"></div></div>
      <div class="hp-text"><span class="heart">♥</span> ${Math.max(0, player.life)} / ${player.maxLife} life</div>
      <div class="hero-meta">Deck ${player.deck.length} · Hand ${player.hand.length}</div>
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
    const affordable = card.cost <= game.you.energy && !busy && !game.over;
    div.className = `card suit-${card.suit} ${card.kind === "spell" ? "spell" : ""} ${index === selected ? "selected" : ""} ${affordable ? "" : "unaffordable"}`;
    div.innerHTML = cardHtml(card);
    div.title = affordable
      ? (card.kind === "spell" ? `Cast ${card.name}` : `Select ${card.name}, then choose a lane`)
      : `Needs ${card.cost} moonlight`;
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
  if (card.cost > game.you.energy) {
    setLog(`<b>${card.name}</b> needs ${card.cost} moonlight — you have ${game.you.energy}.`);
    return;
  }
  if (card.kind === "spell") {
    selected = -1;
    playSpell(game.you, game.foe, index);
    return;
  }
  if (!game.you.board.some((slot) => slot === null)) {
    setLog("All three lanes are full — your creatures must fight first.");
    return;
  }
  selected = selected === index ? -1 : index;
  if (selected >= 0) setLog(`<b>${card.name}</b> chosen — now pick a glowing lane (Q, W or E).`);
  render();
}

function renderEnergy() {
  const { energy, maxEnergy } = game.you;
  let orbs = `<span class="energy-label">☾ Moonlight ${energy}/${maxEnergy}</span>`;
  for (let i = 0; i < maxEnergy; i++) {
    orbs += `<span class="orb ${i < energy ? "" : "spent"}"></span>`;
  }
  els.energy.innerHTML = orbs;
}

function render() {
  if (!game) return;
  els.foeHero.innerHTML = heroHtml(game.foe, true);
  els.youHero.innerHTML = heroHtml(game.you, false);
  renderLanes(els.foeLanes, game.foe, false);
  renderLanes(els.youLanes, game.you, true);
  renderHand();
  renderEnergy();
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
  const picks = ["abyss-whale", "lunar-owl", "nova-drake", "pearl-siren"];
  return `<div class="fan">${picks.map((id) => {
    const card = CARD_BY_ID[id];
    return `<div class="card suit-${card.suit}">${cardHtml(card)}</div>`;
  }).join("")}</div>`;
}

function showTitle() {
  showOverlay(`
    <div class="big-moon">☾</div>
    <h2>Moonlit Tide Duels</h2>
    <p>The Tide Warden guards the Ninth Wave, and the moon only opens the
    harbour to a duelist who can beat them at cards. Three lanes, four suits,
    thirty life each — may your hand rise with the tide.</p>
    ${fanHtml()}
    <div class="difficulty">
      ${Object.entries(DIFFICULTIES).map(([key, diff]) => `
        <button class="diff-btn ${key === difficulty ? "chosen" : ""}" data-diff="${key}" type="button">
          ${diff.label}<small>${diff.blurb}</small>
        </button>`).join("")}
    </div>
    <button class="primary-btn" id="start-btn" type="button">Begin the duel</button>
    <p style="font-size:13px;color:var(--muted)">Click a card, then a lane. Enter ends your turn; your creatures then attack.</p>
  `);
  els.overlayCard.querySelectorAll(".diff-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      difficulty = btn.dataset.diff;
      showTitle();
    });
  });
  $("start-btn").addEventListener("click", startGame);
}

function showHelp() {
  showOverlay(`
    <div class="big-moon">☾</div>
    <h2>How to play</h2>
    <ul class="rules-list">
      <li><b>Goal:</b> bring the Tide Warden from 30 life to 0 before they do the same to you.</li>
      <li><b>Moonlight ☾</b> pays for cards. It refills each turn and grows by 1 per round, up to 8.</li>
      <li><b>Creatures</b> go into one of three lanes. At the end of your turn each ready creature attacks the creature opposite it — or the enemy hero if that lane is open. Defenders strike back.</li>
      <li><b>Swift</b> creatures attack the turn they land; others wait a round. <b>Guard</b> soaks a lane, <b>Pierce</b> spills excess damage to the hero, <b>Splash</b> singes neighbours, <b>Frost</b> freezes the foe opposite.</li>
      <li><b>Spells</b> (gold border) resolve at once: mend, freeze, draw, or call down a falling star.</li>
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
    <div class="big-moon">${won ? "🌕" : "🌑"}</div>
    <h2>${won ? "The harbour opens!" : "The tide wins tonight"}</h2>
    <p>${won
      ? "The Warden bows beneath the full moon and the Ninth Wave parts before you. Every lantern on the harbour lights at once."
      : "The Warden gathers your cards like shells after a storm. The moon, kind as ever, offers another night."}</p>
    <p class="final-score">Rounds played: ${game.round} · Your life: ${Math.max(0, game.you.life)} · Warden's life: ${Math.max(0, game.foe.life)} · Difficulty: ${DIFFICULTIES[difficulty].label}</p>
    ${fanHtml()}
    <button class="primary-btn" id="again-btn" type="button">Duel again</button>
  `);
  $("again-btn").addEventListener("click", startGame);
}

// ---- screenshot scenes ---------------------------------------------------
// ?shot=title|battle|win|loss stages a real game state through the same
// render path a player sees, so screenshots are honest renders of the game.
function stageShot(name) {
  startGame();
  if (name === "title") {
    showTitle();
    return;
  }
  const place = (player, lane, id, hp, ready = true, frozen = false) => {
    const card = CARD_BY_ID[id];
    player.board[lane] = { id, atk: card.atk, hp, maxHp: card.hp, ready, frozen, justPlayed: false };
  };
  game.round = 5;
  game.you.life = 22;
  game.foe.life = 18;
  game.you.maxEnergy = 5;
  game.you.energy = 4;
  game.you.hand = ["wave-serpent", "moonbeam", "coral-pup", "falling-star"];
  game.foe.hand = ["brine-knight", "winter-wish", "tide-fox"];
  place(game.you, 0, "brine-knight", 3);
  place(game.you, 1, "lunar-owl", 3);
  place(game.foe, 0, "pearl-siren", 4);
  place(game.foe, 1, "star-tortoise", 6);
  place(game.foe, 2, "comet-cat", 2, false, true);
  els.banner.textContent = "Round 5 — your move";
  setLog("<b>Comet Cat</b> is frozen solid. Your <b>Lunar Owl</b> can pierce the Star Tortoise — <b>your move.</b>");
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
    if (event.key === "Enter") {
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
  game = {
    you: newPlayer("You", "Moonlit Duelist", "🧑‍🎨", START_LIFE),
    foe: newPlayer("The Tide Warden", "Keeper of the Ninth Wave", "🧙‍♂️", START_LIFE),
    round: 1, turn: "you", over: false, winner: null, foeEnergyBonus: 0,
    log: "The moon rises over the harbour.",
  };
  game.you.maxEnergy = 1;
  game.you.energy = 1;
  for (let i = 0; i < 4; i++) { drawCard(game.you, true); drawCard(game.foe, true); }
  els.banner.textContent = "The harbour at moonrise";
  render();
  showTitle();
}
