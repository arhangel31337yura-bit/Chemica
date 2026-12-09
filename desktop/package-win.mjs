import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const root = fileURLToPath(new URL('../', import.meta.url));
const electronVersion = (await import('electron/package.json', { with: { type: 'json' } })).default.version;
const arch = process.argv[2] ?? 'x64';
if (!['x64', 'arm64'].includes(arch)) throw new Error('Expected x64 or arm64');

const packages = await packager({
  dir: root,
  name: 'Chemica',
  executableName: 'Chemica',
  electronVersion,
  platform: 'win32',
  arch,
  out: path.join(root, 'release'),
  overwrite: true,
  asar: true,
  prune: false,
  ...(process.platform === 'win32' && {
    win32metadata: { FileDescription: 'Chemica', ProductName: 'Chemica' }
  }),
  ignore: location => Boolean(location) && !/^[/\\](?:package\.json$|dist(?:[/\\]|$)|desktop$|desktop[/\\]main\.cjs$)/.test(location)
});
console.log(packages.join('\n'));
