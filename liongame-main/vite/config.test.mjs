import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { host: '127.0.0.1', port: 8080, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
