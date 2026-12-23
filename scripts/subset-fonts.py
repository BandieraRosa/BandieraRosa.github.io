#!/usr/bin/env python3
"""
构建期 CJK 字体自动子集化脚本：
1. 扫描 dist/**/*.html 的可见文本（跳过 <script>/<style>），叠加常用 ASCII 与中文标点；
2. 基于字符集哈希 + 字体包版本在 .astro/font-subset-cache/ 命中缓存，避免重复构建耗时；
3. 按 unicode-range 仅加载命中的分片 WOFF2，内存中子集化后合并为单个极简 WOFF2；
4. 输出 dist/assets/fonts/cjk-subset.css 与缓存版 zhuque-fangsong-subset.ttf（供 Satori OG 图使用）；
5. 额外复制完整的 LXGW WenKai Mono 分片至 dist/assets/fonts/subcutis-lxgw/，仅在 Subcutis 解锁后按需注入。
"""

import glob
import hashlib
import io
import json
import logging
import os
import re
import shutil
import sys
from html.parser import HTMLParser

from fontTools.merge import Merger
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

logging.getLogger("fontTools").setLevel(logging.ERROR)

ROOT = os.getcwd()
DIST_DIR = os.path.join(ROOT, "dist")
CACHE_ROOT = os.path.join(ROOT, ".astro", "font-subset-cache")
OUT_FONTS_DIR = os.path.join(DIST_DIR, "assets", "fonts")
SUBCUTIS_LXGW_DIR = os.path.join(OUT_FONTS_DIR, "subcutis-lxgw")

ZHUQUE_PKG = os.path.join(ROOT, "node_modules", "@free-fonts", "zhuque-fangsong")
LXGW_PKG = os.path.join(ROOT, "node_modules", "lxgw-wenkai-webfont")

EXTRA_CHARS = (
    "".join(chr(c) for c in range(0x20, 0x7F))
    + "，。、；：？！“”‘’（）【】《》—…·「」『』×÷±≈≠≤≥→←↑↓↗↘·"
)


class VisibleTextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip_depth = 0
        self.chars = set()

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip_depth += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self.skip_depth > 0:
            self.skip_depth -= 1

    def handle_data(self, data):
        if self.skip_depth == 0:
            self.chars.update(data)


def read_pkg_version(pkg_dir):
    pkg_json = os.path.join(pkg_dir, "package.json")
    if os.path.exists(pkg_json):
        with open(pkg_json, encoding="utf-8") as f:
            return json.load(f).get("version", "0")
    return "0"


def collect_codepoints():
    extractor = VisibleTextExtractor()
    for html_path in sorted(glob.glob(os.path.join(DIST_DIR, "**", "*.html"), recursive=True)):
        with open(html_path, encoding="utf-8") as f:
            extractor.feed(f.read())
    extractor.chars.update(EXTRA_CHARS)
    # 过滤掉控制字符
    return sorted({ord(ch) for ch in extractor.chars if ord(ch) >= 0x20})


def parse_unicode_range(range_str):
    out = []
    for part in range_str.split(","):
        token = part.strip().upper().replace("U+", "")
        if not token:
            continue
        if "-" in token:
            a, b = token.split("-", 1)
            out.append((int(a, 16), int(b, 16)))
        else:
            val = int(token, 16)
            out.append((val, val))
    return out


def subset_and_merge_family(css_path, base_dir, codepoints, out_woff2, out_ttf=None):
    with open(css_path, encoding="utf-8") as f:
        css_text = f.read()

    blocks = re.findall(r"@font-face\s*\{([^}]+)\}", css_text)
    matched = []
    for block in blocks:
        url_match = re.search(r"url\([\"']?([^\"')]+)[\"']?\)", block)
        range_match = re.search(r"unicode-range:\s*([^;]+)", block)
        if not url_match or not range_match:
            continue
        ranges = parse_unicode_range(range_match.group(1))
        chunk_cps = [c for c in codepoints if any(a <= c <= b for a, b in ranges)]
        if not chunk_cps:
            continue
        font_file = os.path.join(base_dir, url_match.group(1))
        if os.path.exists(font_file):
            matched.append((font_file, chunk_cps))

    if not matched:
        raise RuntimeError(f"未在 {css_path} 中匹配到任何字体分片")

    streams = []
    for font_file, chunk_cps in matched:
        font = TTFont(font_file)
        opts = Options()
        opts.layout_features = ["*"]
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        opts.drop_tables += ["FFTM", "feat", "morx", "DSIG"]
        subsetter = Subsetter(options=opts)
        subsetter.populate(unicodes=chunk_cps)
        subsetter.subset(font)
        font.flavor = None
        buf = io.BytesIO()
        font.save(buf)
        font.close()
        buf.seek(0)
        streams.append(buf)

    if len(streams) == 1:
        merged = TTFont(streams[0])
    else:
        merger = Merger()
        merged = merger.merge(streams)

    if out_ttf is not None:
        merged.flavor = None
        merged.save(out_ttf)

    merged.flavor = "woff2"
    merged.save(out_woff2)
    merged.close()
    return len(matched), os.path.getsize(out_woff2)


def emit_subcutis_full_lxgw():
    """复制完整的 LXGW WenKai Mono (400/700) 分片供 Subcutis 解锁后按需加载。"""
    shutil.rmtree(SUBCUTIS_LXGW_DIR, ignore_errors=True)
    os.makedirs(SUBCUTIS_LXGW_DIR, exist_ok=True)
    files_dir = os.path.join(LXGW_PKG, "files")
    css_parts = []
    copied = set()

    for css_name in ("lxgwwenkaimono-regular.css", "lxgwwenkaimono-bold.css"):
        with open(os.path.join(LXGW_PKG, css_name), encoding="utf-8") as f:
            raw = f.read()
        for rel_url in re.findall(r"url\(['\"]?\./files/([^'\"\)]+)['\"]?\)", raw):
            if rel_url not in copied:
                shutil.copy2(os.path.join(files_dir, rel_url), os.path.join(SUBCUTIS_LXGW_DIR, rel_url))
                copied.add(rel_url)
        rewritten = raw.replace("./files/", "./subcutis-lxgw/")
        css_parts.append(rewritten)

    out_css = os.path.join(OUT_FONTS_DIR, "subcutis-lxgw.css")
    with open(out_css, "w", encoding="utf-8") as f:
        f.write("\n".join(css_parts))
    return len(copied)


def main():
    os.makedirs(OUT_FONTS_DIR, exist_ok=True)
    codepoints = collect_codepoints()

    zhuque_ver = read_pkg_version(ZHUQUE_PKG)
    lxgw_ver = read_pkg_version(LXGW_PKG)
    digest_input = f"zhuque={zhuque_ver}|lxgw={lxgw_ver}|cps={','.join(str(c) for c in codepoints)}"
    full_hash = hashlib.sha256(digest_input.encode("utf-8")).hexdigest()
    short_hash = full_hash[:8]

    cache_dir = os.path.join(CACHE_ROOT, full_hash)
    os.makedirs(cache_dir, exist_ok=True)

    specs = [
        {
            "key": "zhuque",
            "family": "Zhuque Fangsong",
            "weight": 400,
            "css": os.path.join(ZHUQUE_PKG, "zhuque-fangsong.css"),
            "base": ZHUQUE_PKG,
            "woff2_name": f"zhuque-fangsong.{short_hash}.woff2",
            "emit_ttf": True,
        },
        {
            "key": "lxgw400",
            "family": "LXGW WenKai Mono",
            "weight": 400,
            "css": os.path.join(LXGW_PKG, "lxgwwenkaimono-regular.css"),
            "base": LXGW_PKG,
            "woff2_name": f"lxgw-wenkai-mono-400.{short_hash}.woff2",
            "emit_ttf": False,
        },
        {
            "key": "lxgw700",
            "family": "LXGW WenKai Mono",
            "weight": 700,
            "css": os.path.join(LXGW_PKG, "lxgwwenkaimono-bold.css"),
            "base": LXGW_PKG,
            "woff2_name": f"lxgw-wenkai-mono-700.{short_hash}.woff2",
            "emit_ttf": False,
        },
    ]

    cache_hit = True
    report = {}
    for spec in specs:
        cached_woff2 = os.path.join(cache_dir, spec["woff2_name"])
        cached_ttf = os.path.join(cache_dir, "zhuque-fangsong-subset.ttf") if spec["emit_ttf"] else None
        if not os.path.exists(cached_woff2) or (cached_ttf and not os.path.exists(cached_ttf)):
            cache_hit = False
            chunks, size = subset_and_merge_family(
                spec["css"], spec["base"], codepoints, cached_woff2, cached_ttf
            )
            report[spec["key"]] = {"chunks": chunks, "bytes": size, "cached": False}
        else:
            report[spec["key"]] = {"bytes": os.path.getsize(cached_woff2), "cached": True}

        shutil.copy2(cached_woff2, os.path.join(OUT_FONTS_DIR, spec["woff2_name"]))

    # 生成极简阻塞 CSS（仅 3 条 @font-face）
    css_lines = []
    for spec in specs:
        css_lines.append(
            f"""@font-face {{
  font-family: "{spec["family"]}";
  font-style: normal;
  font-weight: {spec["weight"]};
  font-display: swap;
  src: url("./{spec["woff2_name"]}") format("woff2");
}}"""
        )
    out_css_path = os.path.join(OUT_FONTS_DIR, "cjk-subset.css")
    with open(out_css_path, "w", encoding="utf-8") as f:
        f.write("\n".join(css_lines) + "\n")

    lxgw_count = emit_subcutis_full_lxgw()

    # 将元信息打印为单行 JSON，供 postbuild-assets.mjs 读取 zhuque TTF 路径与哈希
    print(
        json.dumps(
            {
                "hash": short_hash,
                "fullHash": full_hash,
                "codepoints": len(codepoints),
                "cacheHit": cache_hit,
                "zhuqueTtf": os.path.join(cache_dir, "zhuque-fangsong-subset.ttf"),
                "subcutisLxgwFiles": lxgw_count,
                "families": report,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"[subset-fonts] ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
