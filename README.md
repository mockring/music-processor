# Music Processor

從網路下載音樂、調整音高、消除人聲的桌面應用程式。

## 前置需求

在執行本應用程式之前，請先安裝以下工具：

### 1. Node.js
- 下載並安裝 Node.js (建議 v18+): https://nodejs.org/

### 2. ffmpeg
```bash
# Windows (使用 winget)
winget install ffmpeg

# 或下載並加入 PATH: https://ffmpeg.org/download.html
```

### 3. Demucs (用於人聲分離)
```bash
pip install demucs
```

## 安裝與執行

```bash
# 進入專案目錄
cd musictool

# 安裝依賴
npm install

# 執行開發模式
npm start
```

## 建構 exe 檔案

```bash
npm run build
```

建構完成後，exe 檔案會在 `dist/` 目錄中。

## Windows 更新

已安裝 v1.1.0 的使用者可下載 v1.1.1 安裝程式覆蓋安裝。序號和機器識別資料存放於使用者設定檔。若安裝程式清除原本的 Python 或 FFmpeg，首次開啟時會提示重新安裝依賴。

從 v1.1.1 起，Windows x64 版啟動時會檢查 GitHub Releases。有新版時，按「下載更新」，下載後按「重新啟動並安裝」。也可在「關於」手動檢查。

第一次處理 YouTube 網址時，程式會下載官方 yt-dlp 和 Deno。之後可在「關於」按「更新 YouTube 下載元件」，獨立更新這兩個元件。

發布 Windows x64 版本時，以同一次建置產出的安裝程式、blockmap 和 latest.yml 建立 GitHub Release，並保留檔名。ARM64 建置位於 dist/arm64，使用獨立安裝檔手動更新。

## 功能說明

### 下載網路音樂
- 複製 YouTube 影片連結
- 貼上至 URL 輸入框
- 點擊 "下載並處理"

### 調整音高
- 拖曳滑桿可調整 -12 到 +12 半音
- 正值 = 升 key，負值 = 降 key

### 消除人聲
- 開啟人聲移除開關
- 應用會使用 Demucs AI 模型分離人聲
- 輸出將只包含樂器部分

### 多軌輸出
- 可選擇輸出 bass、drums、other、vocals 音軌
- 支援單獨輸出任一音軌

## 輸出位置

- 預設輸出資料夾: `C:\Users\[使用者名稱]\Music\MusicProcessor\`
- 輸出格式: WAV、MP3、FLAC

## 技術架構

- **框架**: Electron
- **下載**: yt-dlp
- **音訊處理**: ffmpeg (rubberband)
- **人聲分離**: Demucs (htdemucs_ft model)
- **輸出格式**: WAV、MP3、FLAC
