import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  DecrementResponse,
  IncrementResponse,
  InitResponse,
} from '../../shared/api';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    console.error('API Init Error: postId not found in devvit context');
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const [count, username] = await Promise.all([
      redis.get('count'),
      reddit.getCurrentUsername(),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId: postId,
      count: count ? parseInt(count) : 0,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    console.error(`API Init Error for post ${postId}:`, error);
    let errorMessage = 'Unknown error during initialization';
    if (error instanceof Error) {
      errorMessage = `Initialization failed: ${error.message}`;
    }
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage },
      400
    );
  }
});

api.post('/increment', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', 1);
  return c.json<IncrementResponse>({
    count,
    postId,
    type: 'increment',
  });
});

api.post('/decrement', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', -1);
  return c.json<DecrementResponse>({
    count,
    postId,
    type: 'decrement',
  });
});

api.get('/leaderboard', async (c) => {
  try {
    const scores = await redis.zRange('leaderboard', 0, 9, { by: 'rank', reverse: true });
    return c.json({
      status: 'success',
      scores: scores.map(s => ({ username: s.member, score: s.score }))
    });
  } catch (error) {
    console.error('API Leaderboard Error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to fetch leaderboard' },
      500
    );
  }
});

api.post('/save-score', async (c) => {
  try {
    const { score } = await c.req.json<{ score: number }>();
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    
    const currentHighScore = await redis.zScore('leaderboard', username);
    if (currentHighScore === undefined || score > currentHighScore) {
      await redis.zAdd('leaderboard', { member: username, score });
    }

    return c.json({
      status: 'success',
      username,
      score
    });
  } catch (error) {
    console.error('API Save Score Error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to save score' },
      500
    );
  }
});
