---
title: "SYNTHETIC TEST ENTRY I — 合成测试篇目"
date: 2026-11-22
temp: "fever"
---

这是一条用于验证 Subcutis 加密、解密、白名单净化与防泄漏检测的**合成测试文本**，不含任何真实私人记录。

泄漏探针标识：SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4

- 支持基础无序列表与*斜体*、**加粗**。
- 下方包含安全白名单过滤测试（脚本与内嵌框架应在编译净化阶段被剥离）：

<script>window.__XSS_PROBE = true;</script>
<iframe src="https://evil.example/embed"></iframe>
<a href="javascript:alert(1)">危险链接文本</a>
<a href="https://www.metmuseum.org/">安全外链保留测试</a>

> 真正有边界的私人空间，不依赖隐蔽路径，而依赖密码学与发布隔离。
