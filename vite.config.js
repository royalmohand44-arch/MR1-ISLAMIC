import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

function swManifestPlugin() {
  return {
    name: 'mr1-sw-manifest',
    closeBundle() {
      const distDir = path.resolve('dist');
      const files = [];
      const walk = (dir) => {
        for (const entry of readdirSync(dir)) {
          const full = path.join(dir, entry);
          if (statSync(full).isDirectory()) walk(full);
          else files.push(`/${path.relative(distDir, full).replace(/\\/g, '/')}`);
        }
      };
      walk(distDir);
      const isMushafAsset = (file) => /^\/assets\/Mushaf-.*\.js$/.test(file) || file === '/fonts/qmh-madina.woff2';
      const isOnDemandData = (file) => /^\/data\/(tafsir-muyassar|cities|hadith-library|asma-ul-husna|duas-ruqyah|asbab-nuzul)\.json$/.test(file);
      const ignore = new Set(['/sw.js', '/sw-manifest.json']);
      const mushaf = files.filter((file) => isMushafAsset(file));
      const core = ['/', ...files.filter((file) => !ignore.has(file) && !isMushafAsset(file) && !isOnDemandData(file))];
      writeFileSync(path.join(distDir, 'sw-manifest.json'), JSON.stringify({ core, mushaf }, null, 2));
    },
  };
}

export default defineConfig({
  plugins: [react(), swManifestPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('@supabase')) return 'vendor-supabase';
          if (id.includes('react-router')) return 'vendor-router';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) return 'vendor-react';
        },
      },
    },
  },
  server: { host: '0.0.0.0', allowedHosts: true },
  preview: { host: '0.0.0.0', allowedHosts: true },
});
