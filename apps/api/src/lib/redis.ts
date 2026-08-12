import Redis from 'ioredis';
import { config } from '../config';
import { logger } from './logger';

let redis: Redis | null = null;
let redisReady = false;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(config.redis.url, {
      maxRetriesPerRequest: null, // required by BullMQ
      enableReadyCheck: true,
      lazyConnect: false,
    });

    redis.on('connect', () => {
      redisReady = true;
      logger.info(`Redis connected (${config.redis.url})`);
    });
    redis.on('error', (err) => {
      redisReady = false;
      logger.warn(`Redis error: ${err.message}`);
    });
    redis.on('close', () => {
      redisReady = false;
    });
  }
  return redis;
}

export function isRedisReady() {
  return redisReady && redis?.status === 'ready';
}

export async function pingRedis(): Promise<boolean> {
  try {
    const client = getRedis();
    const result = await client.ping();
    redisReady = result === 'PONG';
    return redisReady;
  } catch {
    redisReady = false;
    return false;
  }
}

export async function getRedisHealth() {
  const started = Date.now();
  const connected = await pingRedis();
  const latencyMs = Date.now() - started;

  if (!connected || !redis) {
    return {
      connected: false,
      latencyMs,
      memoryUsed: null as string | null,
      memoryPeak: null as string | null,
      message: 'Redis disconnected',
    };
  }

  try {
    const info = await redis.info('memory');
    const used = /used_memory_human:([^\r\n]+)/.exec(info)?.[1] ?? null;
    const peak = /used_memory_peak_human:([^\r\n]+)/.exec(info)?.[1] ?? null;
    return {
      connected: true,
      latencyMs,
      memoryUsed: used,
      memoryPeak: peak,
      message: `Connected (${latencyMs}ms)`,
    };
  } catch (err) {
    return {
      connected: true,
      latencyMs,
      memoryUsed: null as string | null,
      memoryPeak: null as string | null,
      message: err instanceof Error ? err.message : 'INFO memory failed',
    };
  }
}

export async function closeRedis() {
  if (redis) {
    await redis.quit().catch(() => undefined);
    redis = null;
    redisReady = false;
  }
}
