// Downloads the MiniLM sentence-embedding model into MODEL_CACHE_DIR (default ./.models) and runs it once.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { env, pipeline } from '@huggingface/transformers';

const dir = process.env.MODEL_CACHE_DIR || path.join(process.cwd(), '.models');
mkdirSync(dir, { recursive: true });
env.cacheDir = dir;
const model = process.env.EMBEDDING_MODEL || 'Xenova/all-MiniLM-L6-v2';
const pipe = await pipeline('feature-extraction', model, { dtype: 'q8' });
const out = await pipe(['Original certificates are withheld by the college'], { pooling: 'mean', normalize: true });
console.log(`MiniLM ready in ${dir}: ${out.dims.join('x')} vector`);
