# Dark Wolf Moderator

English · [Tiếng Việt](README.vi.md)

A phone-first web app for Werewolf (Ma Sói) moderators: build a deck, call the night step by step, run the day vote and keep score across games.

It is a static site with no build step and no server. Data stays in the browser of the device you use. The interface is in Vietnamese (default) and English.

## Run it

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. To use a phone, open the computer's IP address on the same Wi-Fi. Opening `index.html` directly also works.

To host it on GitHub Pages: **Settings → Pages**, then pick the branch that holds `index.html`.

## How a game goes

1. **Players:** create or pick a room (required, so every game is scored), then type names in seating order or paste a list.
2. **Pick cards:** tap the cards you want, or load a saved set. Choose a total score range (default exactly 0).
3. **Deck:** the app builds the closest deck. Replace single cards, ask for another deck, or edit by hand.
4. **Deal:** deal physical cards, or let the app deal and pass the phone around.
5. **Night:** read the line aloud and tap the chosen player. The app moves on when there is nothing left to read.
6. **Day:** announce, discuss, vote, one-minute defense, then lynch or spare.
7. **End:** the app suggests the winner and the moderator confirms.

| Button | What it does |
|---|---|
| Back | Review or change an earlier step of the night; deletes nothing |
| Undo | Reverts your last action |
| Hide roles | Hides roles when someone can see the screen |
| Notes | Fix cards, read the log, change call order and house rules |
| Exit | Drop the game without scoring |
| EN / VI | Switch language (during a game it is inside Notes) |

## Rooms and scoring

- Village or werewolf win: **+1** for each player on that side, dead ones included.
- Third-party win: **+2**. Cross-side lovers with Cupid count as a third party.
- Points per side can be changed in the room screen.
- Ranking is by **average points per game**. Players with fewer than 5 games are listed last.
- Each game keeps a night-by-night history.

**Keeping your data:** clearing browser data deletes the scores, and other devices cannot see them. Use **Back up and restore** in the room screen. Moving to another address (for example from localhost to GitHub Pages) also needs a backup and restore.

## House rules

These are the defaults. Most can be changed under **Rules**.

- The Seer learns **Good** or **Bad**. Bad means a card able to kill at night.
- After the heal potion is used, the Witch is no longer told who was bitten; without poison the Witch checks as Good.
- The Hunter pins one player each night. If the Hunter dies that night or the next day, the pinned player dies too.
- The Bodyguard may protect themselves, but not the same player two nights in a row.
- The Cursed is on the village side until bitten, but counts as one werewolf when building a deck.
- Cross-side lovers and Cupid form their own side.
- While the Big Bad Wolf lives, the pack may bite up to two neighbouring players.
- Jailed players gesture to each other silently. The Jailer may arm one of them, who decides whether to kill; the other does not know whether a weapon was given.
- The moderator tells a player that the Moon Maiden has blocked them.

## Rules reference: Ultimate Werewolf

Dark Wolf (The Kas) appears to be based on **Ultimate Werewolf** by Bézier Games (card names and points match; this is an assumption). When the table's rulebook is unclear, check:

- [Ultimate Edition rulebook](https://rulespal.com/ultimate-werewolf-ultimate-edition/rulebook) (third-party copy)
- [Publisher's page](https://beziergames.com/pages/rules) (did not load when checked on 2026-12-23)

| Rule | Reference | This app |
|---|---|---|
| Cursed before being bitten | Village side, Seer sees a villager | Same |
| Hunter | Picks someone to die with them when killed | House rule: pins every night |
| Bodyguard against night attacks | Protected player cannot die that night; the Hunter's shot is not mentioned | A pinned player still dies even if protected |
| Bodyguard, same player two nights | Not allowed | Same |
| Bodyguard protecting themselves | Not forbidden | Allowed, unless they did so the night before |
| Witch told the victim after healing | Not specified | No longer told |
| Cursed in the werewolf count of a deck | Not specified | Counted |
| Telling the player blocked by the Moon Maiden | No such card | Yes |
| Telling the Village Elder or Tough Guy they were bitten | Not specified | No by default (can be turned on) |
| Before a lynching | Not checked | One-minute defense, then a final vote |
| Cross-side lovers | Own side, win as the last two alive | Cupid joins that side (house rule) |

## Code

| File | Contents |
|---|---|
| `engine.js` | Rules: cards, deck building, night and day resolution, win checks. No DOM |
| `rooms.js` | Scoring, ranking, room storage and backup |
| `app.js` | Interface |
| `index.html`, `style.css` | Page shell and styling |
| `test/` | Tests for `engine.js` and `rooms.js` |

Run the tests with Node.js:

```sh
node --test test/*.test.js
```

English strings sit next to the Vietnamese ones as `L('…', '…')` in `app.js` and `engine.js`, plus the English block at the end of `engine.js`. Winners are always stored in Vietnamese so scoring does not depend on the language.

## License

The code is released under the [MIT License](LICENSE). This is an unofficial tool: the Dark Wolf game, its rules and card content belong to its maker (The Kas) and are not covered by this license.
