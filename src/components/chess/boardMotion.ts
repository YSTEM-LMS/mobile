import { Chess, type Move, type Square } from 'chess.js';

export type BoardMotion = { from: Square; to: Square; step: number };
export const MOVE_ANIMATION_MS = 220;

/** Infer only legal changes, so loading/resetting unrelated positions never slides arbitrary pieces. */
export function boardMotions(
  before: string | null,
  after: string,
): BoardMotion[] {
  if (!before || before === after) return [];
  try {
    const start = new Chess(before);
    const target = new Chess(after);
    const matches = (game: Chess) =>
      game.fen().split(' ').slice(0, 4).join(' ') ===
      target.fen().split(' ').slice(0, 4).join(' ');
    // A puzzle/lesson may publish a learner move and its scripted reply in one render.
    const candidates = (game: Chess, mustSurvive: boolean) =>
      game.moves({ verbose: true }).filter((move) => {
        const destination = target.get(move.to);
        return (
          (!mustSurvive ||
            (destination?.color === move.color &&
              destination.type === (move.promotion ?? move.piece))) &&
          target.get(move.from)?.color !== move.color
        );
      });
    let sequence: Move[] | undefined;
    for (const first of candidates(start, false)) {
      start.move(first);
      if (matches(start)) sequence = [first];
      if (!sequence) {
        for (const second of candidates(start, true)) {
          start.move(second);
          if (matches(start)) sequence = [first, second];
          start.undo();
          if (sequence) break;
        }
      }
      start.undo();
      if (sequence) break;
    }
    return (sequence ?? []).flatMap((move, step) => {
      // A batched reply can capture the learner's piece. Only animate pieces
      // present in the authoritative final position, rather than moving the capturer from the wrong source.
      if (target.get(move.to)?.color !== move.color) return [];
      const motions: BoardMotion[] = [{ from: move.from, to: move.to, step }];
      if (move.isKingsideCastle() || move.isQueensideCastle()) {
        const rank = move.from[1];
        motions.push({
          from: `${move.isKingsideCastle() ? 'h' : 'a'}${rank}` as Square,
          to: `${move.isKingsideCastle() ? 'f' : 'd'}${rank}` as Square,
          step,
        });
      }
      return motions;
    });
  } catch {
    return [];
  }
}
