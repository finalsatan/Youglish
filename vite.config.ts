import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    crx({
      manifest: manifest as any,
      // 确保构建模式下不使用 dev server
      browser: 'chrome'
    })
  ],
  build: {
    // 输出目录
    outDir: 'dist',
    // 清空输出目录
    emptyOutDir: true,
    // Rollup 选项
    rollupOptions: {
      input: {
        // CRXJS 会自动从 manifest.json 中读取入口
      }
    },
    // 确保生成正确的路径
    assetsDir: 'assets',
    // 不使用 polyfill
    target: 'esnext',
    minify: false  // 暂时禁用压缩以便调试
  },
  // 开发服务器配置
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      port: 5173
    }
  }
});
