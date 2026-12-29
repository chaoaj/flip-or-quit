# Flip or Quit

Version 1.0.3

A memory card game with a push-your-luck twist, played against the computer. Made with p5.js.

Based on the card game described at [The Tabletop Family](https://thetabletopfamily.com/flip-or-quit-a-simple-memory-card-game/).

[Play it here](https://chaoaj.github.io/flip-or-quit/)

## How to play

24 cards from a shuffled deck lie face down. On your turn, flip cards one at a time and add up their values.

- **Quit** at any point to keep every card you flipped this turn.
- **Bust** by going over 20, and the cards go back face down in the same spots.

Aces are worth 1, number cards their number, Jacks 11, Queens 12 and Kings 13. When the table is empty, the player with the most cards wins.

The original rules leave a few things open. This version uses:

- You must flip at least one card each turn.
- Each turn starts from a total of 0.
- At exactly 20 you keep your cards automatically, since any other card would bust.
- Equal piles are a tie.
- You go first in the first game, then the first turn swaps every game.

## Difficulty

| Level | Chance the computer remembers each flipped card |
| --- | --- |
| Easy | 50% |
| Medium | 75% |
| Hard | 100% |

The computer watches your flips as well as its own. Memory is the only difference between the levels: it plays the same strategy on each one, and it never looks at a face-down card.

## Controls

| Input | Action |
| --- | --- |
| Mouse or touch | Tap a card to flip it |
| Arrow keys, Home, End | Move between cards |
| Enter or Space | Flip the card |
| Q (while on a card) | Quit and keep your cards |

## Accessibility

Designed to WCAG 2.1 AA:

- Every card is a real button with its row, column and contents announced to screen readers.
- Text contrast is at least 4.5:1, and nothing is shown by color alone.
- After a bust, the cards stay face up until you press the button. There is no time limit.
- Flip animations are off when the device asks for reduced motion.
- The layout fits phones, tablets and desktops in either orientation. Turning the screen in the middle of a game does not move the cards.

## Files

- `game.js`: the rules and the computer player
- `sketch.js`: p5.js drawing and controls
- `index.html`, `style.css`: page layout
- `project/`: sprint templates

## Releases

For each release, update the version here, on the title page, and in the three `?v=` links in `index.html`.

- **1.0.3** (December 29, 2026): click or tap outside the rules to close them.
- **1.0.2** (December 29, 2026): dark green table.
- **1.0.1** (December 29, 2026): fixed a second, blank grid of cards that appeared when the browser had an old copy of `style.css` saved.
- **1.0.0** (December 29, 2026): first release, with Easy, Medium and Hard computer players.
