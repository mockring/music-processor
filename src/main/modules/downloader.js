const { execFile, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const log = require('electron-log');

class Downloader {
  constructor(fileManager, tools, ffmpegBinPath) {
    this.fileManager = fileManager;
    this.tools = tools;
    this.ffmpegBinPath = ffmpegBinPath;
    this.currentProcess = null;
    this.cancelled = false;
  }

  cancel() {
    this.cancelled = true;
    const child = this.currentProcess;
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
    const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
    execFile(taskkill, ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true }, error => {
      if (error && this.currentProcess === child) child.kill();
    });
  }

  async download(url, onProgress) {
    try {
      await this.tools.ensureInstalled();
    } catch (error) {
      log.error('Download tools installation failed:', error.message);
      throw new Error('無法安裝 YouTube 下載元件。請到「關於」更新下載元件後再試');
    }
    if (this.cancelled) throw new Error('下載已取消');

    const outputPath = this.fileManager.generateTempFilePath('youtube', 'wav');
    const args = [
      '--ignore-config',
      '--no-js-runtimes',
      '--js-runtimes', 'deno:' + this.tools.deno,
      '--no-playlist',
      '--no-progress',
      '--no-simulate',
      '--print', 'after_move:%(title)j',
      '-f', 'bestaudio',
      '--extract-audio',
      '--audio-format', 'wav',
      '--ffmpeg-location', this.ffmpegBinPath,
      '-o', outputPath.replace(/%/g, '%%'),
      '--', url
    ];

    return new Promise((resolve, reject) => {
      const env = { ...process.env, PYTHONIOENCODING: 'utf8' };
      const child = spawn(this.tools.ytDlp, args, { env, windowsHide: true });
      this.currentProcess = child;
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', data => { stdout += data; });
      child.stderr.on('data', data => { stderr = (stderr + data).slice(-8192); });
      child.on('error', reject);
      child.on('close', code => {
        this.currentProcess = null;
        if (this.cancelled) return reject(new Error('下載已取消'));
        if (code !== 0) {
          log.error('yt-dlp download failed:', code, stderr);
          return reject(new Error('YouTube 下載失敗。可到「關於」更新下載元件後再試。\n' + stderr.trim()));
        }
        if (!fs.existsSync(outputPath)) return reject(new Error('下載檔案未生成'));

        let title = 'audio';
        try {
          title = JSON.parse(stdout.trim().split(/\r?\n/).pop());
        } catch (error) {
          log.warn('Could not read video title:', error.message);
        }
        const sanitized = String(title).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 100);
        onProgress(100);
        resolve({ filePath: outputPath, title: sanitized || 'audio' });
      });
    });
  }
}

module.exports = { Downloader };
