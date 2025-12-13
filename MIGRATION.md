# Vite + CRXJS 迁移记录

## 迁移日期
2025-12-13

## 迁移原因

Chrome Manifest V3 的 content scripts **不支持原生 ES 模块**（`import/export`）。

### 遇到的问题
```
Uncaught SyntaxError: Cannot use import statement outside a module
```

即使在 `manifest.json` 中设置 `"type": "module"`，content scripts 仍然无法加载 ES 模块。只有 background service worker 支持 ES 模块。

### 解决方案
使用构建工具将 TypeScript 模块打包成单个 IIFE（立即执行函数）文件。

## 选择 Vite + CRXJS 的理由

### 对比其他方案

| 方案 | 优点 | 缺点 | 选择 |
|------|------|------|------|
| 内联代码 | 零依赖 | 不可维护（单文件 600+ 行） | ❌ |
| esbuild | 极快、简单 | 需手动配置 Chrome 扩展特性 | ⚠️ |
| Vite + CRXJS | HMR、专为扩展设计 | 依赖较大 | ✅ |

### CRXJS 的优势
- 🔥 **HMR（热模块替换）**：修改代码后扩展自动重载
- 📦 **自动打包**：自动处理 content scripts、background、popup 等
- 🎯 **Chrome 扩展专用**：自动生成正确的 manifest.json
- ⚡ **Vite 生态**：可使用大量 Vite 插件

## 迁移步骤

### 1. 安装依赖
```bash
npm install -D vite @crxjs/vite-plugin
```

### 2. 创建 `vite.config.ts`
```typescript
import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';

export default defineConfig({
  plugins: [
    crx({
      manifest: manifest as any,
      browser: 'chrome'
    })
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'assets',
    target: 'esnext',
    minify: false  // 开发阶段禁用压缩
  }
});
```

### 3. 更新 `package.json`
```json
{
  "scripts": {
    "dev": "vite",           // 开发模式（HMR）
    "build": "vite build",   // 生产构建
    "preview": "vite preview",
    "type-check": "tsc --noEmit"
  }
}
```

### 4. 更新 `manifest.json`
```json
{
  "background": {
    "service_worker": "src/background.ts"  // 指向源文件
  },
  "content_scripts": [
    {
      "js": ["src/content.ts"],  // 指向源文件
      "matches": ["*://www.youtube.com/*"]
    }
  ]
}
```

CRXJS 会自动：
- 将 `src/background.ts` 编译为 `dist/service-worker-loader.js`
- 将 `src/content.ts` 打包为 `dist/assets/content.ts-<hash>.js`
- 更新 `dist/manifest.json` 中的路径

### 5. 还原 import 路径
移除之前为了兼容 ES 模块添加的 `.js` 扩展名：

```typescript
// 之前（为了 ES 模块）
import { extractSubtitleData } from './utils/subtitle-parser.js';

// 现在（Vite 会自动处理）
import { extractSubtitleData } from './utils/subtitle-parser';
```

### 6. 测试
```bash
# 构建
npm run build

# 在 Chrome 中加载 dist/ 目录
# chrome://extensions/ → "加载已解压的扩展程序" → 选择 dist/
```

## 开发工作流变化

### 之前（tsc）
```bash
npm run build              # 编译 TypeScript
# 手动刷新 chrome://extensions/
# 手动刷新 YouTube 页面
```

### 现在（Vite）

**生产构建**（同之前）：
```bash
npm run build
# 在 Chrome 中刷新扩展
```

**开发模式**（推荐）：
```bash
npm run dev                # 启动 Vite 开发服务器
# 修改代码 → 自动重新编译
# 扩展自动重载！
```

## 项目结构变化

```
youglish/
├── src/                    # 源代码（不变）
│   ├── content.ts
│   ├── background.ts
│   ├── utils/
│   │   └── subtitle-parser.ts
│   └── types/
│       └── youtube.d.ts
├── dist/                   # Vite 构建输出
│   ├── manifest.json       # CRXJS 自动生成
│   ├── assets/             # 打包后的 JS/CSS
│   │   ├── content.ts-<hash>.js
│   │   └── background.ts-<hash>.js
│   ├── service-worker-loader.js
│   └── icons/              # 复制的资源
├── manifest.json           # 源 manifest（指向 src/）
├── vite.config.ts          # 新增：Vite 配置
├── tsconfig.json           # TypeScript 配置（不变）
└── package.json            # 更新了 scripts
```

## 构建输出示例

```bash
$ npm run build

vite v7.2.7 building client environment for production...
✓ 8 modules transformed.
dist/service-worker-loader.js          0.05 kB
dist/icons/icon16.png                  0.08 kB
dist/icons/icon48.png                  0.12 kB
dist/icons/icon128.png                 0.28 kB
dist/.vite/manifest.json               0.70 kB │ gzip: 0.27 kB
dist/manifest.json                     1.32 kB │ gzip: 0.53 kB
dist/assets/content.ts-Dx0C4Elj.js     7.04 kB │ gzip: 2.18 kB
dist/assets/background.ts-54q89-LY.js  1.13 kB │ gzip: 0.49 kB
✓ built in 139ms
```

## 验证成功

### Content Script 加载
```
✅ YouTube AI English Coach: Content script loaded on YouTube page
✅ YouTube video detected: jNQXAC9IVRw
✅ Extracting subtitle data...
✅ Subtitles extracted successfully: {...}
```

### Background Service Worker
```
✅ YouTube AI English Coach: Background service worker loaded
✅ Background received message: SUBTITLE_DATA_READY
```

### 消息通信
```
✅ Content → Background → Side Panel
✅ 字幕数据正确传递
```

## 已知问题

### ❌ 问题：无字幕视频提示不够友好
**现象**：选择无字幕视频时，侧边栏显示 "Failed to load subtitles"

**解决方案**（Milestone 3）：
- 在侧边栏添加更友好的提示
- 建议用户选择有字幕的视频
- 显示如何查看视频是否有字幕

## 后续优化

### 短期
- [ ] 启用代码压缩（生产构建）
- [ ] 添加 source map（便于调试）
- [ ] 优化构建速度

### 长期
- [ ] 探索 Code Splitting（减小初始加载体积）
- [ ] 添加 PWA 支持（如果需要）
- [ ] 集成测试框架（Vitest）

## 参考资源

- [CRXJS Vite Plugin](https://crxjs.dev/vite-plugin/)
- [Vite 文档](https://vitejs.dev/)
- [Chrome Extension Manifest V3](https://developer.chrome.com/docs/extensions/mv3/)

## 总结

✅ **迁移成功！**

通过引入 Vite + CRXJS：
1. 解决了 ES 模块导入问题
2. 保持了代码模块化和可维护性
3. 获得了 HMR 等现代开发体验
4. 为未来的功能扩展打下了良好基础

**代价**：
- node_modules 增加约 20 MB（仅开发依赖）
- 构建步骤略微复杂（但 CRXJS 自动化了大部分工作）

**值得吗？** 绝对值得！🎉
