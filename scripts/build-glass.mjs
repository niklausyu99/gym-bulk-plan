import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const licenses=['src/liquid-glass/LICENSE','src/licenses/ui-sdk.txt']
  .map(path=>readFileSync(resolve(root,path),'utf8').trim());
await build({
  absWorkingDir:root,
  entryPoints:['src/glass-runtime.tsx'],
  outfile:'app/glass-runtime.js',
  bundle:true,
  jsx:'automatic',
  format:'esm',
  target:'safari16',
  minify:true,
  banner:{js:'/*!\n'+licenses.join('\n\n')+'\n*/'},
  legalComments:'inline',
  define:{'process.env.NODE_ENV':'"production"'}
});
