import { defineConfig } from 'vite';
// 상대 주소로 빌드하므로 https://tj-jiub.github.io/matjjang-taja/ 같은 하위 폴더에서도 그대로 열린다
export default defineConfig({ base: './', server: { watch: { ignored: ['**/backup/**', '**/.shots/**', '**/blender/**', '**/media/**'] } }, build: { target: 'es2022', chunkSizeWarningLimit: 5500 } });
