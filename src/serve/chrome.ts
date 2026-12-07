/**
 * Opening of the dashboard in Chrome (docs/01-ARCHITECTURE.md §2.1 step 7): Chrome where Windows installs it,
 * otherwise the default browser, with a message. Node only.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Usual places of chrome.exe on Windows (machine-wide, then per user). */
export function chromeCandidates(env: NodeJS.ProcessEnv): string[] {
  const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(
    (root): root is string => root !== undefined && root !== '',
  );
  return roots.map((root) => join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
}

export type OpenResult = { browser: 'chrome' | 'default'; command: string };

type Spawn = (command: string, args: string[]) => void;

const detachedSpawn: Spawn = (command, args) => {
  const child = spawn(command, args, { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
};

/** Opens `url` in Chrome if it can be found, else in the default browser. */
export function openInChrome(
  url: string,
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  exists: (path: string) => boolean = existsSync,
  run: Spawn = detachedSpawn,
): OpenResult {
  if (platform === 'win32') {
    const chrome = chromeCandidates(env).find(exists);
    if (chrome !== undefined) {
      run(chrome, [url]);
      return { browser: 'chrome', command: chrome };
    }
    run('explorer.exe', [url]);
    return { browser: 'default', command: 'explorer.exe' };
  }
  if (platform === 'darwin') {
    run('open', ['-a', 'Google Chrome', url]);
    return { browser: 'chrome', command: 'open' };
  }
  run('xdg-open', [url]);
  return { browser: 'default', command: 'xdg-open' };
}
