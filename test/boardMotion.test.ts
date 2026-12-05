import { Chess } from 'chess.js';
import { boardMotions } from '../src/components/chess/boardMotion';

function positionAfter(fen: string, moves: string[]) {
  const game = new Chess(fen);
  for (const move of moves) game.move(move);
  return game.fen();
}

describe('chessboard move animation inference', () => {
  const initial = new Chess().fen();

  it('animates a single incoming move without changing its position', () => {
    const after = positionAfter(initial, ['e4']);
    expect(boardMotions(initial, after)).toEqual([
      { from: 'e2', to: 'e4', step: 0 },
    ]);
  });

  it('recognizes a batched learner move and reply in order', () => {
    expect(boardMotions(initial, positionAfter(initial, ['e4', 'e5']))).toEqual(
      [
        { from: 'e2', to: 'e4', step: 0 },
        { from: 'e7', to: 'e5', step: 1 },
      ],
    );
  });

  it('slides both king and rook when castling', () => {
    const before = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    expect(boardMotions(before, positionAfter(before, ['O-O']))).toEqual([
      { from: 'e1', to: 'g1', step: 0 },
      { from: 'h1', to: 'f1', step: 0 },
    ]);
  });

  it('does not confuse a learner piece with the opponent that captures it in a batched reply', () => {
    const before = '4k3/8/2p5/3p4/4P3/8/8/4K3 w - - 0 1';
    expect(
      boardMotions(before, positionAfter(before, ['exd5', 'cxd5'])),
    ).toEqual([{ from: 'c6', to: 'd5', step: 1 }]);
  });

  it.each([
    [
      'rnbqkbnr/pppp1ppp/8/4p3/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2',
      'dxe5',
      'd4',
      'e5',
    ],
    ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'exd6', 'e5', 'd6'],
    ['4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a8=N', 'a7', 'a8'],
  ])(
    'handles captures, en passant and promotion (%s)',
    (before, move, from, to) => {
      expect(boardMotions(before, positionAfter(before, [move]))).toEqual([
        { from, to, step: 0 },
      ]);
    },
  );

  it('does not animate initial loads, unchanged positions, resets or invalid data', () => {
    expect(boardMotions(null, initial)).toEqual([]);
    expect(boardMotions(initial, initial)).toEqual([]);
    expect(boardMotions(positionAfter(initial, ['e4']), initial)).toEqual([]);
    expect(boardMotions('not-a-fen', initial)).toEqual([]);
  });
});
