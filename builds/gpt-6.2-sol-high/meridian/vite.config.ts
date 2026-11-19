import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  plugins: [{
    name:'precache-assets',
    generateBundle(_options,bundle){
      const paths=Object.keys(bundle).filter(name=>name.startsWith('assets/')).map(name=>'./'+name);
      this.emitFile({type:'asset',fileName:'precache.json',source:JSON.stringify(paths)});
    }
  }],
  build: { chunkSizeWarningLimit: 1700 }
});
