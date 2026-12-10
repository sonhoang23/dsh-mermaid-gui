import { build } from 'esbuild'
import { mkdir } from 'node:fs/promises'
await mkdir('lib',{recursive:true})
await build({entryPoints:['src/index.ts'],outfile:'lib/index.js',bundle:true,platform:'node',format:'esm',packages:'external',target:'node24'})
const browser={bundle:true,platform:'browser',target:'es2022',jsx:'automatic',loader:{'.css':'text'},define:{'process.env.NODE_ENV':'"production"'},minify:true}
await build({...browser,entryPoints:['src/client/index.tsx'],outfile:'lib/client.js',format:'cjs',
  external:['react','react/jsx-runtime','react-dom','react-dom/client','@deepseek-ai/cordis'],
  banner:{js:'window.__ModuleLoader__.load({ id: "dsh-mermaid-gui", factory: (require) => { var module = { exports: {} }; var exports = module.exports;'},
  footer:{js:'return module.exports; } });'}})
await build({...browser,entryPoints:['src/demo.tsx'],outfile:'demo/app.js',format:'esm'})
