// Serves a library build.py made with the app that ships, and studio.py as Studio's Codex:
//
//   bun docs/screenshots/host.ts <out> <port> [--teach]
//
// Without --teach the teacher never answers, so retaking the screenshots uses no Codex; with it the teacher is the real
// Codex, for teaching the course again (drive.mjs). Needs `bun install` and `bun run build:web` in app/.
import { join, resolve } from 'node:path';
import type { ModelAccess } from '../../app/core/model/runner';
import { CodexAgent } from '../../app/core/studio/codex-agent';
import { CodexStatus, result } from '../../app/local/checks';
import { Launcher } from '../../app/local/launcher';
import { codexModels, localStudio } from '../../app/local/seams';
import { startServer } from '../../app/local/serve';
import { TeacherSettings } from '../../app/local/settings';

const [folder, port] = process.argv.slice(2);
const out = resolve(folder);
const library = join(out, 'library');
const settings = new TeacherSettings(join(out, 'config', 'settings.json'));
const python = resolve(import.meta.dir, '../../.venv/bin/python');

const silent: ModelAccess = {
  runner: () => ({
    run: (_prompt, { signal }) => new Promise<void>((done) => (signal.aborted ? done() : signal.addEventListener('abort', () => done()))),
  }),
};

const started = startServer({
  folders: [],
  library,
  port: Number(port),
  settings,
  models: process.argv.includes('--teach') ? codexModels({}, settings) : silent,
  studio: localStudio(library, new CodexAgent([python, join(import.meta.dir, 'studio.py'), join(out, 'studio.log')]), join(out, 'config', 'studio.json')),
  // Not this computer's Codex, launcher or files.
  checks: new CodexStatus(async () => [], async () => result('answers', true)),
  launcher: new Launcher({ path: join(out, 'no-launcher', 'throughline.desktop'), kind: 'linux', start: () => {} }),
  openPath: () => {},
});
console.log(started.url);
