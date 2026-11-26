---
title: "[PLACEHOLDER] eBPF uprobe 与零侵入调度尾延迟追踪笔记"
description: "无配图纯文字技术列表条目示例：验证刊物索引中长标题列表对齐与高密度扫描效率。"
pubDate: 2026-11-15
category: "tech"
tags: ["eBPF", "Linux", "Systems"]
draft: false
---

本文为验证刊物式双轨目录中的纯文字技术条目（无封面图配图，上线前替换为正式文章）。

在观测微秒级运行时抖动时，探针本身引入的上下文切换开销必须显著低于待测窗口。通过将环形采样缓存绑定到 per-CPU `BPF_MAP_TYPE_RINGBUF` 并延迟符号解析，可以在生产负载下保持亚微秒级的观测足迹。
