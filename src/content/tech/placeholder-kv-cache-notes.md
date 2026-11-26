---
title: "[PLACEHOLDER] KV Cache 量化与访存带宽建模笔记"
description: "以占位技术笔记验证中英混排、Shiki 双主题高亮、代码复制与 KaTeX 宽公式横向滚动表现。"
pubDate: 2026-11-20
updatedDate: 2026-11-24
category: "tech"
tags: ["CUDA", "LLM", "Systems", "量化"]
featured: true
cover: "/assets/writing/kv-cache-bandwidth-cover.webp"
coverAlt: "HBM 带宽受限下的 Roofline 曲线与 UINT8 压缩 INT4 反量化位布局图解"
draft: false
toc: true
---

> 本文为系统构建阶段的**占位技术示例**，用于验收技术文排版、代码复制、KaTeX 公式、目录导航及 Pagefind 中英混排搜索。

## 带宽受限阶段的基本建模

在自回归解码阶段（Autoregressive Decoding），算子往往受限于 HBM 访存带宽而非峰值算力。记批次大小为 $B$、序列长度为 $S$、注意力头维数为 $d_h$、KV 头数为 $n_{kv}$，则单步读取 KV Cache 的字节数可表示为：

$$
\text{Bytes}_{\text{KV}}(B, S, L, n_{kv}, d_h, b_q) = 2 \cdot L \cdot B \cdot S \cdot n_{kv} \cdot d_h \cdot \frac{b_q}{8} + \text{ScaleOffset}(B, S, L, n_{kv}, g_s)
$$

上式故意设置较宽的公式表达，用于验证移动端与窄屏下 `.katex-display` 能够独立横向滚动而不撑破页面整体宽度。

### 线程束内反量化核函数示例

下面是一段用于验证 Shiki 日夜语法高亮与复制按钮反馈的 CUDA / C++ 示例片段：

```cpp
template <int GROUP_SIZE>
__device__ inline float dequant_int4_val(uint8_t packed, int lane_half, float scale, float zero) {
  int q = (lane_half == 0) ? (packed & 0x0F) : ((packed >> 4) & 0x0F);
  return (static_cast<float>(q) - zero) * scale;
}
```

## 工程验证清单

1. 切换 `DAY / NIGHT` 时，代码块保持可读的多色语法主题。
2. 窄屏 `<1024px` 下右侧目录自动折叠为文首可展开 `CONTENTS` 面板。
3. 支持“量化”、“KV Cache”、“具身智能”等中英文混合词组在 Pagefind 中准确召回。
