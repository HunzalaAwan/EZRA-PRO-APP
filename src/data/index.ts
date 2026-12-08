import { env } from '@/lib/env';

import { demoRepository } from './demo';
import { liveRepository } from './live';
import type { Repository } from './repository';

/** The data source for this build: seeded demo data, or the live backend. */
export const repo: Repository = env.demo ? demoRepository : liveRepository;

export * from './types';
