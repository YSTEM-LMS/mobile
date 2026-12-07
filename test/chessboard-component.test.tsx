import { act, render, fireEvent, within } from '@testing-library/react-native';
import { ChessBoard_component } from '@/components/chess/Chessboard-component';
import { StyleSheet } from 'react-native';
import { Chess } from 'chess.js';
import { SvgXml } from 'react-native-svg';
import {
  Gesture,
  type GestureStateChangeEvent,
  type PanGesture,
  type PanGestureHandlerEventPayload,
} from 'react-native-gesture-handler';

const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('ChessBoard_component', () => {
  afterEach(() => jest.restoreAllMocks());

  test.each([
    ['w', 'd4', 'd5', 'Black', 'White'],
    ['b', 'd5', 'd4', 'White', 'Black'],
  ] as const)(
    '%s queen capture replaces the old SVG instead of reusing its native paths',
    (turn, from, to, capturedColor, movingColor) => {
      const game = new Chess(`8/7k/8/3q4/3Q4/8/8/K7 ${turn} - - 0 1`);
      const screen = render(<ChessBoard_component fen={game.fen()} />);
      const capturedSvg = screen
        .getByLabelText(`${capturedColor} q on ${to}`)
        .findByType(SvgXml);

      game.move({ from, to });
      screen.rerender(<ChessBoard_component fen={game.fen()} />);

      expect(screen.queryByLabelText(`${capturedColor} q on ${to}`)).toBeNull();
      expect(screen.queryByLabelText(`${movingColor} q on ${from}`)).toBeNull();
      expect(
        screen.getByLabelText(`${movingColor} q on ${to}`).findByType(SvgXml),
      ).not.toBe(capturedSvg);
    },
  );

  function gesturePoint(x: number, y: number) {
    return { x, y } as GestureStateChangeEvent<PanGestureHandlerEventPayload>;
  }

  async function drop(
    gesture: PanGesture,
    from: [number, number],
    to: [number, number],
    success: boolean,
  ) {
    expect(gesture.config.enabled).toBe(true);
    await act(async () => {
      const start = gesturePoint(...from);
      gesture.handlers.onBegin?.(start);
      gesture.handlers.onStart?.(start);
      gesture.handlers.onFinalize?.(gesturePoint(...to), success);
    });
  }
  test('Starting position renders correctly', () => {
    const { getByLabelText } = render(
      <ChessBoard_component fen={STARTING_FEN} />,
    );

    expect(getByLabelText('Chess square e4')).toBeTruthy();
    expect(getByLabelText('White p on e2')).toBeTruthy();
  });

  test('Custom FEN renders correctly', () => {
    const fen = '8/8/8/8/8/8/4K3/7k w - - 0 1';

    const { getByLabelText, queryByLabelText } = render(
      <ChessBoard_component fen={fen} />,
    );

    expect(getByLabelText('White k on e2')).toBeTruthy();
    expect(queryByLabelText('White p on e2')).toBeNull();
  });

  test('White orientation renders correctly', () => {
    const { getAllByLabelText } = render(
      <ChessBoard_component fen={STARTING_FEN} orientation="white" />,
    );

    const squares = getAllByLabelText(/^Chess square /);
    expect(squares).toHaveLength(64);
    expect(squares[0].props.accessibilityLabel).toBe('Chess square a8');
    expect(squares[63].props.accessibilityLabel).toBe('Chess square h1');
  });

  test('Black orientation renders correctly', () => {
    const { getAllByLabelText } = render(
      <ChessBoard_component fen={STARTING_FEN} orientation="black" />,
    );

    const squares = getAllByLabelText(/^Chess square /);
    expect(squares).toHaveLength(64);
    expect(squares[0].props.accessibilityLabel).toBe('Chess square h1');
    expect(squares[63].props.accessibilityLabel).toBe('Chess square a8');
  });

  test.each([
    ['white', 'a8', '8', 'h1', 'h'],
    ['black', 'h1', '1', 'a8', 'a'],
  ] as const)(
    'Coordinates stay inside the edge squares in %s orientation',
    (orientation, rankSquare, rank, fileSquare, file) => {
      const screen = render(
        <ChessBoard_component fen={STARTING_FEN} orientation={orientation} />,
      );
      expect(screen.getAllByTestId(/^rank-label-/)).toHaveLength(8);
      expect(screen.getAllByTestId(/^file-label-/)).toHaveLength(8);
      const rankLabel = within(
        screen.getByLabelText(`Chess square ${rankSquare}`),
      ).getByTestId(`rank-label-${rankSquare}`);
      const fileLabel = within(
        screen.getByLabelText(`Chess square ${fileSquare}`),
      ).getByTestId(`file-label-${fileSquare}`);
      expect(rankLabel.props.children).toBe(rank);
      expect(fileLabel.props.children).toBe(file);
      expect(rankLabel.props.pointerEvents).toBe('none');
      expect(fileLabel.props.pointerEvents).toBe('none');
      expect(StyleSheet.flatten(rankLabel.props.style).color).toBe('#B58863');
      expect(StyleSheet.flatten(fileLabel.props.style).color).toBe('#B58863');
    },
  );

  test('Coordinates can be hidden without hiding squares or pieces', () => {
    const screen = render(
      <ChessBoard_component fen={STARTING_FEN} labels={false} />,
    );
    expect(screen.queryAllByTestId(/^(rank|file)-label-/)).toHaveLength(0);
    expect(screen.getAllByLabelText(/^Chess square /)).toHaveLength(64);
    expect(screen.getByLabelText('White p on e2')).toBeTruthy();
  });

  test('Selecting a piece highlights legal destinations', () => {
    const { getByLabelText, getByTestId, queryByTestId, queryAllByTestId } =
      render(<ChessBoard_component fen={STARTING_FEN} />);

    // No indicators before anything is selected.
    expect(queryAllByTestId(/^legal-move-/)).toHaveLength(0);

    // Select the white pawn on e2.
    fireEvent.press(getByLabelText('Chess square e2'));

    expect(getByTestId('legal-move-e3')).toBeTruthy();
    expect(getByTestId('legal-move-e4')).toBeTruthy();
    expect(queryByTestId('legal-move-e5')).toBeNull();
  });

  test('Illegal moves are rejected', () => {
    const onMove = jest.fn();

    const { getByLabelText } = render(
      <ChessBoard_component fen={STARTING_FEN} onMove={onMove} />,
    );

    fireEvent.press(getByLabelText('Chess square e2'));
    fireEvent.press(getByLabelText('Chess square e5'));

    expect(onMove).not.toHaveBeenCalled();
  });

  test('Legal moves trigger the callback', () => {
    const onMove = jest.fn();

    const { getByLabelText } = render(
      <ChessBoard_component fen={STARTING_FEN} onMove={onMove} />,
    );

    fireEvent.press(getByLabelText('Chess square e2'));
    fireEvent.press(getByLabelText('Chess square e4'));

    expect(onMove).toHaveBeenCalledWith('e2', 'e4');
  });

  test.each([
    ['white', 180, 260, 180, 180],
    ['black', 140, 60, 140, 140],
  ] as const)(
    'A legal drop on the %s board emits one move',
    async (orientation, x, y, toX, toY) => {
      const pan = jest.spyOn(Gesture, 'Pan');
      const onMove = jest.fn();
      const { getByTestId, getByLabelText } = render(
        <ChessBoard_component
          fen={STARTING_FEN}
          orientation={orientation}
          onMove={onMove}
        />,
      );
      fireEvent(getByTestId('chessboard-grid'), 'layout', {
        nativeEvent: { layout: { width: 320 } },
      });
      await drop(
        pan.mock.results.at(-1)?.value as PanGesture,
        [x, y],
        [toX, toY],
        true,
      );
      expect(onMove).toHaveBeenCalledTimes(1);
      expect(onMove).toHaveBeenCalledWith('e2', 'e4');
      expect(getByLabelText('White p on e2')).toBeTruthy();
    },
  );

  test.each([
    ['illegal', true, 180, 140],
    ['off-board', true, 320, 180],
    ['canceled', false, 180, 180],
  ] as const)(
    'An %s drop leaves the parent position intact',
    async (_reason, success, x, y) => {
      const pan = jest.spyOn(Gesture, 'Pan');
      const onMove = jest.fn();
      const { getByTestId, getByLabelText } = render(
        <ChessBoard_component fen={STARTING_FEN} onMove={onMove} />,
      );
      fireEvent(getByTestId('chessboard-grid'), 'layout', {
        nativeEvent: { layout: { width: 320 } },
      });
      await drop(
        pan.mock.results.at(-1)?.value as PanGesture,
        [180, 260],
        [x, y],
        success,
      );
      expect(onMove).not.toHaveBeenCalled();
      expect(
        StyleSheet.flatten(getByLabelText('White p on e2').props.style).opacity,
      ).toBeUndefined();
    },
  );

  test('Drag target highlighting disappears when a gesture is canceled', async () => {
    const pan = jest.spyOn(Gesture, 'Pan');
    const onMove = jest.fn();
    const screen = render(
      <ChessBoard_component fen={STARTING_FEN} onMove={onMove} />,
    );
    fireEvent(screen.getByTestId('chessboard-grid'), 'layout', {
      nativeEvent: { layout: { width: 320 } },
    });
    const gesture = pan.mock.results.at(-1)?.value as PanGesture;
    await act(async () => {
      gesture.handlers.onBegin?.(gesturePoint(180, 260));
      gesture.handlers.onStart?.(gesturePoint(180, 260));
    });
    expect(screen.getByTestId('chessboard-hover').props.pointerEvents).toBe(
      'none',
    );
    await act(async () => {
      gesture.handlers.onUpdate?.({
        ...gesturePoint(180, 180),
        translationX: 0,
        translationY: -80,
      });
      gesture.handlers.onFinalize?.(gesturePoint(180, 180), false);
    });
    expect(screen.queryByTestId('chessboard-hover')).toBeNull();
    expect(onMove).not.toHaveBeenCalled();
  });

  test('Parent position updates render the destination even in read-only mode', () => {
    const screen = render(<ChessBoard_component fen={STARTING_FEN} disabled />);
    fireEvent(screen.getByTestId('chessboard-grid'), 'layout', {
      nativeEvent: { layout: { width: 320 } },
    });
    screen.rerender(
      <ChessBoard_component
        fen="rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
        disabled
      />,
    );
    expect(screen.getByLabelText('White p on e4')).toBeTruthy();
    expect(screen.queryByLabelText('White p on e2')).toBeNull();
  });

  test('Disabled mode prevents moves', () => {
    const onMove = jest.fn();

    const { getByLabelText } = render(
      <ChessBoard_component
        fen={STARTING_FEN}
        disabled={true}
        onMove={onMove}
      />,
    );

    fireEvent.press(getByLabelText('Chess square e2'));
    fireEvent.press(getByLabelText('Chess square e4'));

    expect(onMove).not.toHaveBeenCalled();
  });

  test('Last-move highlighting works', () => {
    const { getByLabelText } = render(
      <ChessBoard_component
        fen={STARTING_FEN}
        lastMove={{ from: 'e2', to: 'e4' }}
      />,
    );

    const background = (label: string) =>
      StyleSheet.flatten(getByLabelText(label).props.style).backgroundColor;

    expect(background('Chess square e2')).toBe('#C9D957');
    expect(background('Chess square e4')).toBe('#C9D957');
    // d4 is unrelated to the last move.
    expect(background('Chess square d4')).not.toBe('#C9D957');
  });

  test('Invalid FEN produces a safe error state', () => {
    const { getByText } = render(
      <ChessBoard_component fen="not-a-valid-fen" />,
    );

    expect(
      getByText('Unable to display chessboard. Invalid FEN position.'),
    ).toBeTruthy();
  });
});
