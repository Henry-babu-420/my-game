import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/')) return 'vendor-deps';
          if (
            id.includes('/src/world/RamMandir.js') ||
            id.includes('\\src\\world\\RamMandir.js') ||
            id.includes('/src/world/WaterPark.js') ||
            id.includes('\\src\\world\\WaterPark.js') ||
            id.includes('/src/world/AmusementPark.js') ||
            id.includes('\\src\\world\\AmusementPark.js') ||
            id.includes('/src/world/DJClub.js') ||
            id.includes('\\src\\world\\DJClub.js') ||
            id.includes('/src/world/SchoolCampus.js') ||
            id.includes('\\src\\world\\SchoolCampus.js')
          ) {
            return 'world-landmarks';
          }
          if (
            id.includes('/src/entities/') ||
            id.includes('\\src\\entities\\')
          ) {
            return 'game-entities';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
});
