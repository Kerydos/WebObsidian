import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: {
    proxy: {
      '/api': { target: 'http://127.0.0.1:3000', ws: true },
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // CodeMirror·Lezer(에디터 엔진)와 아이콘 라이브러리를 별도 청크로 분리해
        // 단일 청크가 500kB 권장 한도를 넘지 않게 하고 캐시 효율을 높인다.
        // 에디터 코어와 아이콘만 별도 청크로 분리한다. language-data가 동적으로 불러오는
        // 언어 패키지(@codemirror/lang-* 등)는 그룹에서 제외해 각각 작은 청크로 남긴다.
        advancedChunks: {
          groups: [
            { name: 'codemirror', test: /[\\/]node_modules[\\/](@codemirror[\\/](autocomplete|commands|language|lint|search|state|view)|@uiw)[\\/]/ },
            { name: 'lezer', test: /[\\/]node_modules[\\/]@lezer[\\/](common|highlight|lr|markdown)[\\/]/ },
            { name: 'lucide', test: /[\\/]node_modules[\\/]lucide-react[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'WebObsidian',
        short_name: 'WebObsidian',
        description: 'A local-first Markdown knowledge workspace',
        theme_color: '#171512',
        background_color: '#f4f0e8',
        display: 'standalone',
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
      },
    }),
  ],
});
