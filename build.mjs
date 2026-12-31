import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

if (!existsSync('src/index.html')) throw new Error('Create src/index.html first. Read brief/brief.md.');
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('src', 'dist', {
  recursive: true,
  filter: p => !p.endsWith('.js') && !p.endsWith('hero-manifest.json')
});
await build({ entryPoints:['src/main.js'], bundle:true, minify:true, format:'esm', target:['es2020'], outfile:'dist/main.js' });

const html=readFileSync('dist/index.html','utf8');
if(!/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html)) throw new Error('The preview needs a noindex robots meta tag.');
function walk(d){return readdirSync(d).flatMap(f=>{const p=join(d,f);return statSync(p).isDirectory()?walk(p):[p];});}
for(const f of walk('dist').filter(f=>/\.(html|css|js)$/.test(f))){
 const t=readFileSync(f,'utf8');
 if(/Soldiers Home Rd|Dayton Cincinnati Pike/i.test(t)) throw new Error('Street address found in '+f);
}
const size=walk('dist').reduce((n,f)=>n+statSync(f).size,0);
console.log('Built preview into dist/ ('+(size/1024/1024).toFixed(2)+' MB)');
