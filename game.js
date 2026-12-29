// game.js
// The rules of Flip or Quit and the computer player.
// Nothing in this file draws anything, so it can be read (or tested) on its own.

const LIMIT = 20; // a total above this is a bust
const CARDS_ON_TABLE = 24;
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = ["spades", "hearts", "diamonds", "clubs"];

const YOU = 0;
const COMPUTER = 1;

// The only difference between levels is how often the computer remembers
// a card it has seen flipped.
const LEVELS = {
  easy: { name: "Easy", recall: 0.5 },
  medium: { name: "Medium", recall: 0.75 },
  hard: { name: "Hard", recall: 1 },
};

// ---------------------------------------------------------------- the rules

class FlipOrQuitGame {
  constructor(firstPlayer = YOU, random = Math.random) {
    this.random = random;
    this.turn = firstPlayer;
    this.phase = "flipping"; // "flipping", "bust" or "over"
    this.flipped = []; // positions flipped this turn, in order
    this.piles = [[], []]; // cards won by each player
    this.cards = this.deal();
  }

  // Shuffle a full 52-card deck and put the first 24 cards on the table.
  deal() {
    const deck = [];
    for (const suit of SUITS) {
      RANKS.forEach((rank, i) => {
        // Ace is 1, Jack 11, Queen 12, King 13
        deck.push({ rank, suit, value: i + 1, state: "down" });
      });
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck.slice(0, CARDS_ON_TABLE);
  }

  get total() {
    return this.flipped.reduce((sum, i) => sum + this.cards[i].value, 0);
  }

  get cardsLeft() {
    return this.cards.filter((card) => card.state !== "taken").length;
  }

  // At exactly 20 every card would bust, and with nothing face down there is
  // nothing to flip. Either way the player can only quit.
  get mustQuit() {
    return this.total === LIMIT || !this.cards.some((card) => card.state === "down");
  }

  canFlip(index) {
    return this.phase === "flipping" && !this.mustQuit && this.cards[index].state === "down";
  }

  canQuit() {
    return this.phase === "flipping" && this.flipped.length > 0;
  }

  flip(index) {
    if (!this.canFlip(index)) return null;
    const card = this.cards[index];
    card.state = "up";
    this.flipped.push(index);
    if (this.total > LIMIT) this.phase = "bust";
    return card;
  }

  // Keep every card flipped this turn. Returns how many were kept.
  quit() {
    if (!this.canQuit()) return 0;
    const kept = this.flipped.length;
    for (const i of this.flipped) {
      this.cards[i].state = "taken";
      this.piles[this.turn].push(this.cards[i]);
    }
    this.nextTurn();
    return kept;
  }

  // After a bust, the cards go face down in the same places.
  turnCardsBack() {
    if (this.phase !== "bust") return;
    for (const i of this.flipped) this.cards[i].state = "down";
    this.nextTurn();
  }

  nextTurn() {
    this.flipped = [];
    this.phase = this.cardsLeft === 0 ? "over" : "flipping";
    if (this.phase !== "over") this.turn = 1 - this.turn;
  }
}

// ------------------------------------------------------- the computer player

class ComputerPlayer {
  constructor(recall, random = Math.random) {
    this.recall = recall; // 0.5, 0.75 or 1
    this.random = random;
    this.memory = new Map(); // position -> card value
  }

  // Called for EVERY flip, by either player. Each flip is a fresh roll, so at
  // 50% recall the computer knows about half of the cards that have been seen.
  watchFlip(index, value) {
    if (this.random() < this.recall) {
      this.memory.set(index, value);
    } else {
      this.memory.delete(index);
    }
  }

  // Decide what to do next. Returns a position to flip, or "quit".
  // It only uses its memory. It never looks at a face-down card.
  chooseMove(game) {
    const known = [];
    const unknown = [];
    game.cards.forEach((card, index) => {
      if (card.state !== "down") return;
      if (this.memory.has(index)) known.push({ index, value: this.memory.get(index) });
      else unknown.push(index);
    });
    known.sort((a, b) => a.value - b.value); // cheapest cards first

    const values = known.map((k) => k.value);
    const best = bestMove(game.total, game.flipped.length, values, unknown.length);

    if (best === "known") return known[0].index;
    if (best === "unknown") return unknown[Math.floor(this.random() * unknown.length)];
    return "quit";
  }
}

// Work out which choice wins the most cards on average this turn:
// quit now, flip the lowest card we remember, or gamble on an unknown card
// (treating Ace to King as equally likely).
function bestMove(startTotal, startCount, knownValues, unknownCount) {
  const solved = new Map();

  function solve(total, count, used, unknowns) {
    const key = `${total},${count},${used},${unknowns}`;
    if (solved.has(key)) return solved.get(key);

    // You must flip at least one card before you can quit.
    let best = { move: "quit", cards: count > 0 ? count : -1 };

    if (used < knownValues.length && total + knownValues[used] <= LIMIT) {
      const cards = solve(total + knownValues[used], count + 1, used + 1, unknowns).cards;
      if (cards > best.cards) best = { move: "known", cards };
    }

    if (unknowns > 0) {
      let sum = 0;
      for (let value = 1; value <= RANKS.length; value++) {
        // A bust wins 0 cards, so it adds nothing to the sum.
        if (total + value <= LIMIT) {
          sum += solve(total + value, count + 1, used, unknowns - 1).cards;
        }
      }
      const cards = sum / RANKS.length;
      if (cards > best.cards) best = { move: "unknown", cards };
    }

    solved.set(key, best);
    return best;
  }

  return solve(startTotal, startCount, 0, unknownCount).move;
}

// Lets Node load this file for testing. Browsers skip it.
if (typeof module !== "undefined") {
  module.exports = { FlipOrQuitGame, ComputerPlayer, bestMove, LEVELS, LIMIT, YOU, COMPUTER };
}
