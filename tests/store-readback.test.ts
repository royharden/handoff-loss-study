import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { writeRun } from '../src/store/jsonl';
import { ungradedBundle } from './m5-fixture';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const tsxCli = join(repoRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs');

describe('shipped journal read-back', () => {
  it('writes with writeRun and reads that directory through a new hls verify process', () => {
    const root = mkdtempSync(join(tmpdir(), 'hls-readback-'));
    try {
      const directory = join(root, 'run');
      const written = writeRun(directory, ungradedBundle());
      const child = spawnSync(process.execPath, [tsxCli, 'cli/hls.ts', 'verify', directory], {
        cwd: repoRoot,
        encoding: 'utf8',
        timeout: 60_000,
        windowsHide: true,
      });
      expect(child.status, child.stderr).toBe(0);
      const body = JSON.parse(child.stdout) as { verified: { runId: string; scoreRecomputed: boolean }[]; graderRerun: boolean };
      const row = body.verified[0];
      expect(row?.runId).toBe(written.runId);
      expect(row?.scoreRecomputed).toBe(false);
      expect(body.graderRerun).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
