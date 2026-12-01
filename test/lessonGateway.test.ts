import { AppError } from '../src/services/api/apiError';
import { createApiLessonGateway } from '../src/features/lessons/api/ApiLessonGateway';
import { createFakeLessonGateway } from '../src/features/lessons/api/fakeLessonGateway';
import { sanitizedLessonResponseFixture } from '../src/features/lessons/api/lesson.fixtures';
import type { ApiClientInterface } from '../src/types/apiClient.types';

const request = {
  piece: 'The Fork Use the fork, Luke',
  lessonNumber: 2,
};

const createClient = (
  response: unknown = sanitizedLessonResponseFixture,
): ApiClientInterface => ({
  get: jest.fn().mockResolvedValue(response),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
});

describe('Lesson Gateway', () => {
  it('uses the endpoint and encodes query parameters', async () => {
    const client = createClient();
    await createApiLessonGateway(client).getLesson({
      piece: 'The Fork & Mate',
      lessonNumber: 2,
    });
    expect(client.get).toHaveBeenCalledWith(
      '/lessons/getLesson?piece=The+Fork+%26+Mate&lessonNum=2',
      { signal: undefined },
    );
  });

  it('accepts and maps a puzzle lesson response', async () => {
    await expect(
      createApiLessonGateway(createClient()).getLesson(request),
    ).resolves.toEqual({
      startFen: 'sanitized-fen',
      name: 'Sanitized lesson',
      info: 'Sanitized lesson instructions.',
      solution: 'e2e4',
      goal: null,
      opponentConstraints: [
        { type: 'AVOID_CAPTURING' },
        { type: 'AVOID_SQUARES', squares: ['a1'] },
      ],
      maxMoves: 10,
    });
  });

  it.each([
    [1, 'Introduction', 'e2e4'],
    [2, 'Challenge', 'd2d4'],
  ])(
    'loads seeded lesson %s by normalizing its goal placeholder',
    async (lessonNumber, name, solution) => {
      const client = createClient({
        startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        name,
        info: 'Local demo lesson.',
        solution,
        goal: 1,
        opponentConstraints: [],
        maxMoves: 10,
        moves: [],
      });

      await expect(
        createApiLessonGateway(client).getLesson({
          piece: 'Knight - It moves in an L shape',
          lessonNumber: Number(lessonNumber),
        }),
      ).resolves.toMatchObject({ name, solution, goal: null });
    },
  );

  it.each([2, 'CAPTURE'])(
    'rejects an unsupported goal value %s',
    async (goal) => {
      await expect(
        createApiLessonGateway(
          createClient({ ...sanitizedLessonResponseFixture, goal }),
        ).getLesson(request),
      ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
    },
  );

  it('rejects a placeholder goal without a solution', async () => {
    await expect(
      createApiLessonGateway(
        createClient({
          ...sanitizedLessonResponseFixture,
          solution: null,
          goal: 1,
        }),
      ).getLesson(request),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });

  it('accepts a free-play lesson response with a structured goal', async () => {
    await expect(
      createApiLessonGateway(
        createClient({
          ...sanitizedLessonResponseFixture,
          solution: null,
          goal: { type: 'CAPTURE', min: 1 },
        }),
      ).getLesson(request),
    ).resolves.toMatchObject({
      solution: null,
      goal: { type: 'CAPTURE', min: 1 },
    });
  });

  it('rejects a lesson that has both a solution and a goal', async () => {
    await expect(
      createApiLessonGateway(
        createClient({
          ...sanitizedLessonResponseFixture,
          goal: { type: 'CAPTURE', min: 1 },
        }),
      ).getLesson(request),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      message: 'Lesson data was not in the expected format',
    });
  });

  it('rejects a lesson with neither a solution nor a goal', async () => {
    await expect(
      createApiLessonGateway(
        createClient({
          ...sanitizedLessonResponseFixture,
          solution: null,
          goal: null,
        }),
      ).getLesson(request),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      message: 'Lesson data was not in the expected format',
    });
  });

  it('has a functioning fake gateway without a server', async () => {
    await expect(
      createFakeLessonGateway().getLesson(request),
    ).resolves.toMatchObject({
      name: 'Sanitized lesson',
    });
  });

  describe('Error Handling', () => {
    it('throws a controlled error for invalid responses', async () => {
      await expect(
        createApiLessonGateway(
          createClient({ startFen: 'missing fields' }),
        ).getLesson(request),
      ).rejects.toMatchObject({
        name: 'AppError',
        code: 'INVALID_RESPONSE',
        message: 'Lesson data was not in the expected format',
      });
    });

    it('safely handles request failures', async () => {
      const client = createClient();
      (client.get as jest.Mock).mockRejectedValue(
        new AppError('NETWORK_ERROR', 'Unable to connect to the server.'),
      );

      await expect(
        createApiLessonGateway(client).getLesson(request),
      ).rejects.toMatchObject({
        name: 'AppError',
        code: 'NETWORK_ERROR',
        message: 'Unable to connect to the server.',
      });
    });
  });
});
