# Milestone 2 测试指南

## 测试准备

1. **编译项目**
   ```bash
   npm run build
   ```

2. **加载扩展到 Chrome**
   - 打开 `chrome://extensions/`
   - 启用"开发者模式"
   - 点击"加载已解压的扩展程序"
   - 选择项目根目录（包含 manifest.json）
   - 如果已加载，点击刷新按钮

## 测试场景

### 场景 1: 有人工英文字幕的视频

**测试视频推荐**:
- TED Talks: https://www.youtube.com/watch?v=xxxx
- 教育频道视频（通常有高质量人工字幕）

**预期结果**:
- ✓ 侧边栏显示视频标题、频道名、时长
- ✓ 字幕类型显示: Manual (en)
- ✓ 显示字幕片段数量
- ✓ 显示前 5 条字幕预览
- ✓ 状态显示: "✓ Subtitles loaded (XXX segments)"

**验证步骤**:
1. 打开 YouTube 视频
2. 点击扩展图标打开侧边栏
3. 检查开发者控制台:
   - "YouTube video detected: xxx"
   - "Extracting subtitle data..."
   - "Subtitles extracted successfully: {title: ..., cueCount: ..., trackType: 'manual', language: 'en'}"
4. 检查侧边栏显示是否正确

---

### 场景 2: 仅有自动生成英文字幕的视频

**测试视频推荐**:
- 个人 Vlog 视频（通常只有自动字幕）
- 最近上传的视频

**预期结果**:
- ✓ 侧边栏显示视频信息
- ✓ 字幕类型显示: Auto-generated (en)
- ✓ 正确提取自动字幕内容

**注意**: 自动字幕质量可能较低，但应能正常提取。

---

### 场景 3: 无英文字幕的视频

**测试视频推荐**:
- 外语视频（无英文字幕）
- 音乐 MV（通常无字幕）

**预期结果**:
- ✗ 显示错误消息: "✗ Failed to load subtitles"
- ✗ 错误原因: "No English subtitles available"
- ✗ 提示: "Make sure the video has English subtitles available."

**验证步骤**:
1. 打开无英文字幕的视频
2. 检查侧边栏是否显示友好的错误提示
3. 检查控制台错误日志

---

### 场景 4: SPA 路由切换测试

**测试步骤**:
1. 打开一个有字幕的视频
2. 确认侧边栏正确显示字幕
3. 点击相关视频或搜索结果，跳转到另一个视频
4. 检查侧边栏是否自动更新为新视频的字幕

**预期结果**:
- ✓ 自动检测 URL 变化
- ✓ 重新提取新视频的字幕
- ✓ 侧边栏内容更新

---

## 调试技巧

### 1. 查看控制台日志

**YouTube 页面控制台** (F12):
```
YouTube AI English Coach: Content script loaded on YouTube page
YouTube video detected: xxx
Extracting subtitle data...
Subtitles extracted successfully: {...}
```

**侧边栏控制台** (右键侧边栏 > 检查):
```
YouTube AI English Coach: Side panel loaded
Side panel received message: SUBTITLE_DATA_READY
Subtitle data displayed: {...}
```

**Background 控制台** (chrome://extensions/ > 背景页 > 检查视图):
```
YouTube AI English Coach: Background service worker loaded
Background received message: SUBTITLE_DATA_READY
Subtitle data ready, forwarding to side panels
```

### 2. 检查字幕数据结构

在 YouTube 页面控制台输入:
```javascript
ytInitialPlayerResponse.captions
```

应该看到 `playerCaptionsTracklistRenderer.captionTracks` 数组。

### 3. 手动测试字幕 API

在 YouTube 页面控制台输入:
```javascript
// 获取字幕 URL
const track = ytInitialPlayerResponse.captions.playerCaptionsTracklistRenderer.captionTracks[0];
console.log(track.baseUrl + '&fmt=json3');

// 手动获取字幕
fetch(track.baseUrl + '&fmt=json3')
  .then(r => r.json())
  .then(data => console.log(data));
```

---

## 常见问题排查

### 问题 1: 侧边栏没有显示任何内容

**可能原因**:
- 扩展未正确加载
- Content Script 未注入

**解决方法**:
1. 检查 `chrome://extensions/` 确认扩展已启用
2. 刷新 YouTube 页面
3. 重新加载扩展（点击刷新按钮）

### 问题 2: 字幕提取失败

**可能原因**:
- YouTube 页面结构变化
- `ytInitialPlayerResponse` 对象不存在

**解决方法**:
1. 检查控制台是否有错误
2. 手动检查 `window.ytInitialPlayerResponse` 是否存在
3. 尝试等待更长时间（YouTube 异步加载）

### 问题 3: 字幕内容显示为空

**可能原因**:
- TimedText API 返回格式变化
- 网络请求被阻止

**解决方法**:
1. 检查网络面板 (Network tab) 查看 timedtext 请求
2. 检查请求响应是否为有效 JSON
3. 验证 JSON 解析逻辑

---

## 已知限制

1. **方案 B 未实现**: 目前仅实现了方案 A（从 `ytInitialPlayerResponse` 提取），方案 B（拦截 API 请求）作为备用方案待实现。

2. **仅支持英文字幕**: 当前版本优先选择英文字幕，其他语言字幕会被忽略。

3. **页面加载延迟**: YouTube 的 `ytInitialPlayerResponse` 对象可能需要 1-2 秒才能加载完成，在此期间字幕提取会失败。

---

## 下一步: Milestone 3

一旦 Milestone 2 测试通过，即可开始 Milestone 3 - LLM 集成 + 配置界面。

主要任务:
- 创建 LLM 类型定义
- 实现配置管理器
- 实现 OpenAI 兼容的 API 客户端
- 创建 Prompt 模板
- 实现基础聊天功能
