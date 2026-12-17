const axios = require('axios');
const { execFile } = require('child_process');
const { createHash } = require('crypto');
const { existsSync } = require('fs');
const fs = require('fs/promises');
const path = require('path');
const { promisify } = require('util');
const log = require('electron-log');

const run = promisify(execFile);
const assetLimit = 150 * 1024 * 1024;

class DownloadTools {
  constructor(userData, arch = process.arch) {
    this.arch = arch === 'arm64' ? 'arm64' : 'x64';
    this.directory = path.join(userData, 'download-tools', this.arch);
    this.ytDlp = path.join(this.directory, 'yt-dlp.exe');
    this.deno = path.join(this.directory, 'deno.exe');
    this.update = null;
  }

  get installed() {
    return existsSync(this.ytDlp) && existsSync(this.deno);
  }

  async ensureInstalled() {
    if (this.update) {
      try {
        await this.update;
      } catch (error) {
        if (!this.installed) throw error;
      }
    } else if (!this.installed) {
      await this.updateTools();
    }
  }

  updateTools() {
    if (!this.update) {
      this.update = this.installLatest().finally(() => { this.update = null; });
    }
    return this.update;
  }

  async installLatest() {
    await fs.mkdir(this.directory, { recursive: true });
    const staging = await fs.mkdtemp(path.join(this.directory, 'staging-'));
    try {
      const arm = this.arch === 'arm64';
      const ytDlpAsset = arm ? 'yt-dlp_arm64.exe' : 'yt-dlp.exe';
      const denoAsset = 'deno-' + (arm ? 'aarch64' : 'x86_64') + '-pc-windows-msvc.zip';
      const [ytRelease, denoRelease] = await Promise.all([
        this.latestAsset('yt-dlp/yt-dlp', ytDlpAsset),
        this.latestAsset('denoland/deno', denoAsset)
      ]);

      const ytVersion = await this.version(this.ytDlp);
      const denoVersion = await this.version(this.deno);
      const updateYt = ytVersion !== ytRelease.version;
      const updateDeno = denoVersion !== denoRelease.version;

      const stagedYt = path.join(staging, 'yt-dlp.exe');
      const stagedDeno = path.join(staging, 'deno.exe');
      if (updateYt) {
        await this.downloadAsset(ytRelease, stagedYt);
        if (await this.version(stagedYt) !== ytRelease.version) {
          throw new Error('yt-dlp 版本驗證失敗');
        }
      }
      if (updateDeno) {
        const archive = path.join(staging, 'deno.zip');
        await this.downloadAsset(denoRelease, archive);
        const tar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
        await run(tar, ['-xf', archive, '-C', staging, 'deno.exe'], {
          windowsHide: true, timeout: 60_000
        });
        if (await this.version(stagedDeno) !== denoRelease.version) {
          throw new Error('Deno 版本驗證失敗');
        }
      }
      if (updateDeno) await fs.rename(stagedDeno, this.deno);
      if (updateYt) await fs.rename(stagedYt, this.ytDlp);
      return { version: ytRelease.version, updated: updateYt || updateDeno };
    } finally {
      await fs.rm(staging, { recursive: true, force: true }).catch(error => {
        log.warn('Could not clean download-tools staging directory:', error.message);
      });
    }
  }

  async latestAsset(repo, name) {
    const { data } = await axios.get('https://api.github.com/repos/' + repo + '/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
      timeout: 20_000,
      signal: AbortSignal.timeout(30_000)
    });
    const tag = data.tag_name;
    if (typeof tag !== 'string' || !/^v?\d+(?:\.\d+){2,3}$/.test(tag)) {
      throw new Error('無法辨識下載元件的版本');
    }
    const asset = data.assets?.find(item => item.name === name);
    if (!asset || !/^sha256:[a-f\d]{64}$/.test(asset.digest) ||
        !Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > assetLimit) {
      throw new Error('找不到可驗證的下載元件');
    }

    return {
      version: tag.replace(/^v/, ''),
      url: 'https://github.com/' + repo + '/releases/download/' + tag + '/' + name,
      sha256: asset.digest.slice(7),
      size: asset.size
    };
  }

  async downloadAsset(asset, destination) {
    const { data } = await axios.get(asset.url, {
      responseType: 'arraybuffer',
      maxContentLength: asset.size,
      maxRedirects: 3,
      timeout: 30_000,
      signal: AbortSignal.timeout(5 * 60_000)
    });
    if (data.length !== asset.size || createHash('sha256').update(data).digest('hex') !== asset.sha256) {
      throw new Error('下載元件完整性驗證失敗');
    }
    await fs.writeFile(destination, data, { flag: 'wx' });
  }

  async version(executable) {
    if (!existsSync(executable)) return null;
    try {
      const { stdout } = await run(executable, ['--version'], { windowsHide: true, timeout: 30_000 });
      return stdout.trim().match(/^(?:deno )?(\d+(?:\.\d+){2,3})(?:\s|$)/)?.[1] ?? null;
    } catch (error) {
      log.warn('Could not read download tool version:', path.basename(executable), error.message);
      return null;
    }
  }
}

module.exports = { DownloadTools };
