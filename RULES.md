# Rules sources and adjudications

This file is for maintainers. The player-facing rulebook lives in `app/i18n.mjs`
and is rendered by the in-app `Rules / Правілы` dialog. The engine that implements
everything below is `app/rules.mjs`.

## Sources

- **Overview:** [Беларускія шахматы](https://be.wikipedia.org/wiki/Беларускія_шахматы) on Belarusian Wikipedia. Its history section lists earlier piece names; the app uses the 2020 rulebook names.
- **Primary:** the publisher's bilingual 2020 rulebook, PDF pages 4–11 and 14–21:
  <https://api.pchess.by/Files/PDF/%D0%9F%D1%80%D0%B0%D0%B2%D1%96%D0%BB%D1%8B%202020.pdf>
  (retrievable; the publisher's homepage was unavailable at review time).
  The Belarusian text of the throne square contains a `c7:g7` typo for the palace
  range; the official English text gives `c3:g7`, which this app uses.
  In the primary source the palace limitation applies to an heir's throne entry,
  not to coronation.
- **Superseded:** the 2008 sketch ruleset
  <https://nashaziamlia.org/2008/04/01/1296/> — not used.
- Mechanics are implemented independently; no publisher text, artwork or code is
  reproduced. Game mechanics themselves are not copyrightable expression.

The app supplies deterministic adjudication where the book is silent or ambiguous.
Those choices are app conventions, not publisher rulings; they are summarised in
the in-app “App interpretations / Тлумачэнні ў праграме” section.

## Implementation cross-check

These repositories are comparison material, not rules authorities. No reuse
license was found in the reviewed repositories; no code, tests, or artwork was copied.

| Reference | Finding and use here |
| --- | --- |
| [PRAS web app](https://github.com/prasby/bl-chess) | Its Rokaš test distinguishes an heir attacking the throne from occupying it. An independently written case in `test/throne.test.mjs` now covers that distinction. Its setup and three-square castling differ from the 2020 booklet; do not import those choices. |
| [AndrryArmor desktop app](https://github.com/AndrryArmor/BelarusianLithuanianChess) | Separates rules from UI, as this app already does. Its `FindAvailableCells` excludes the `Prince` (heir) from throne entry, so it is not a rules oracle. |
| [kidimp Java CLI](https://github.com/kidimp/BelChess) | Uses capture-ordered alpha-beta at fixed depth. `app/ai.mjs` already orders captures and searches within a time budget; no engine replacement is planned. |

If play uncovers a rule mismatch, record the rulebook section here and add one
independent failing position before changing `app/rules.mjs`. If a reproducible
position exposes weak CPU play, add it to `test/ai.test.mjs` before tuning the
search. Otherwise leave both alone.

## Board, opening and geometry

- 81 squares, files `a`–`i`, ranks 1–9; index `(rank-1)*9 + (file-'a')`.
  Dark pieces never switch move direction.
- Opening: White rank 1 `LMVKAGMVL`, rank 2 nine `r`; Black rank 9
  `LVMGAKVML`, rank 8 nine `r`. White moves first. 36 pieces; White has 22
  opening moves (18 ratnik steps/doubles, 4 knight leaps).
- Piece names: `A` Князь (Prince), `K` Княжыч (Heir), `G` Гетман (Hetman),
  `L` Ладдзя / Вежа (Ship / Tower), `M` Гармата (Cannon), `V` Вершнік (Horseman),
  `r` Ратнік (Foot Soldier). Standard chess names below describe move shapes only.
- `A`: one step, eight directions. `K`: one or two queen-direction steps,
  intermediate square empty. `G`: queen rays. `L`: orthogonal rays.
  `M`: diagonal rays. `V`: L-leap over pieces. `r`: one step forward into an
  empty cell; two steps only from its own starting rank through an empty cell;
  captures one square forward diagonally. No en passant (not in the publication).
- Friendly pieces block landing and rays. A non-royal may neither land on `e5`
  nor slide through it; any move with an intermediate `e5` is forbidden, except
  `K` sliding through an empty `e5`. A knight has no traversed squares but still
  may not land on `e5`.
- Attack uses geometric geometry, ignoring pins (FIDE article 3.1.3 convention).
  All pieces may attack `e5` as a ray endpoint despite the landing restriction;
  ratnik forward moves are not attacks. Beyond `e5` a non-`K` ray terminates.
  `e5` is never attacked by a ray that would have to traverse `e5` itself.

## Throne and Rokaš

- Only `A` or `K` may enter `e5`, and only when not attacked afterwards;
  `K` additionally requires a same-side `A` somewhere in the palace `c3:g7`.
- Entering announces `throne`. If the opponent then completes one legal action
  that leaves the same occupier on `e5` with `e5` unattacked, the occupier's
  side wins (`throne` result).
- An opponent move that attacks `e5` announces `rokash` and cancels the hold.
- While held under Rokaš, the occupier's next action must vacate `e5` or remove
  *all* attackers by capture or interposition; merely defending `e5` is not
  enough. If the piece stays and clears the attack, it must survive a new
  opposing reply. Ordinary check may coexist with Rokaš; both constraints apply.
- With no legal reply, the normal mate/stalemate rule decides; a throne win is
  never awarded without a completed opposing action. A Rokaš with no legal
  defense that is not check is a stalemate under this implementation (the book
  names no separate result).

## Heir, prince and coronation

- While a side has an heir, its prince off the throne is capturable and may
  remain attacked; no check is announced on it.
- If the prince is captured, the side's only next action is `crown` on its
  heir: the heir is replaced by `A`, consuming one turn, independent of palace
  location.
- If the heir is under geometric attack and no safe coronation is legal, the
  position is mate by app convention. A coronation at `e5` must also satisfy
  the throne-defense rule.
- With no heir, an existing prince may not be captured and cannot be left
  attacked by its own action; check and mate use that safety rule.
- Safety follows the *resulting* roster: restoring an heir does not evade an
  existing check unless the prince is made safe on that action; crowning the
  sole heir must leave the new prince safe. An heir captured while its prince
  is attacked can therefore create check. Valid play can never leave both
  royals absent without the game ending.

## Restoration (deferred replacement)

- A ratnik arriving on the last rank may optionally be replaced immediately,
  or later as a separate turn, even if an earlier choice was possible.
- Only `K G L M V` may be restored, only below the opening quota of that kind
  (`K:1`, `G:1`, `L:2`, `M:2`, `V:2`), counted from the current roster — not
  from enemy captures or ever-captured flags.
- A ratnik left on the last rank has no board move until restored. A replacement
  heir is allowed after coronation; a restored bishop may be on either colour;
  no second prince, no new ratnik. A restored rook never gains castling rights.
  The booklet says only that absent pieces return after a delay; the quotas,
  optional timing and original-prince restriction are this app's reading.

## Castling

- Original unmoved prince on the e-file and original unmoved corner rook on the
  same home rank, all squares between empty; neither the prince's current square
  nor any intervening square may be attacked. Intermediate prince steps are
  checked with its original square vacated; final safety is checked on the
  resulting board.
- Rights clear when the corresponding original moves or is captured and are
  never restored. The symmetric 9-file layout allows both distances in either
  direction (the publication assigns no directions to distances):
  left `e→c, a→d` or `e→b, a→c`; right `e→g, i→f` or `e→h, i→g`.
  Each castling is one turn. Standard-chess castling and draw rules are not
  imported wholesale.

## Termination, draws and scoring

After a committed action, in order: throne win; no legal next action
(mate if checked or unable to crown safely, otherwise stalemate); third
occurrence of the same position identity (board, turn, castling rights —
throne and succession are derived; clock and counters excluded); 100
successive capture-free plies.

- Every actual capture resets the no-capture counter; ratnik movement,
  restoration and coronation without capture do not.
- The initial position counts as occurrence one.
- These rules resolve the book's ambiguous “three times” / “50 moves”
  wording. There is no insufficient-material draw: the throne remains available.
- Scores: 2–0 for throne, resignation or timeout; 1–0 for mate; ½–½ for all
  draws (reversed for Black).

Session-owned results (`agreement`, `resign`, `timeout`) are decided by
`app/match.mjs`, not by the rules engine.

## Notation key (history)

Latin `A K G L M V r` / Cyrillic `А К Г Л М В р` piece codes, complete
coordinates, promotion suffix `(X)`, coronation `^`, castling `O-O`/`O-O-O`
with coordinates, status suffixes `# + - × * ~ =`.
