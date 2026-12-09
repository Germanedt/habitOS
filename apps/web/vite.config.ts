import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
const proxy = { '/api': 'http://localhost:3000' };
export default defineConfig({ envDir: '../api', plugins: [react()], server: { port: 5173, proxy }, preview: { port: 4173, proxy }, build: { chunkSizeWarningLimit: 800 } });
