import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const STAGING_DIR = path.join(ROOT, '.pagefind-staging');
const PAGEFIND_OUT = path.join(DIST_DIR, 'pagefind');

// 严格白名单：仅允许公开展示与文章内容目录进入 Pagefind 索引构建阶段
const PUBLIC_WHITELIST = ['index.html', 'projects', 'blog', 'archive'];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else if (src.endsWith('.html')) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('dist 目录不存在，请先运行 astro build');
  }

  fs.rmSync(STAGING_DIR, { recursive: true, force: true });
  fs.rmSync(PAGEFIND_OUT, { recursive: true, force: true });
  fs.mkdirSync(STAGING_DIR, { recursive: true });

  for (const rel of PUBLIC_WHITELIST) {
    const src = path.join(DIST_DIR, rel);
    if (fs.existsSync(src)) {
      copyRecursive(src, path.join(STAGING_DIR, rel));
    }
  }

  const pagefindBin = path.join(
    ROOT,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'pagefind.cmd' : 'pagefind',
  );

  try {
    execFileSync(
      pagefindBin,
      ['--site', STAGING_DIR, '--output-path', PAGEFIND_OUT],
      { stdio: 'inherit' },
    );
  } finally {
    fs.rmSync(STAGING_DIR, { recursive: true, force: true });
  }
}

main();
