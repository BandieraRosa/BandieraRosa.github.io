---
title: "[PLACEHOLDER] Sparse Voxel Mapping Pipeline"
order: 2
summary: "轻量稀疏体素局部建图与实时碰撞检测前端（占位示例项目，上线前请替换为真实项目）。"
role: "Algorithm & GPU Kernel"
stack: ["Rust", "WGPU", "ROS 2", "Eigen"]
repoUrl: ""
demoUrl: ""
image: "/assets/projects/voxel-mapping-evidence.webp"
imageAlt: "Sparse Voxel Mapping Pipeline 稀疏体素块占用切片与 WGPU 计算管线各 Pass 耗时分布（总帧时 1.94ms < 2.40ms 预算）"
imageCaption: "FIG. 02 // 128³ SPARSE VOXEL SLICE & WGPU COMPUTE PASS PROFILE (1.94ms / 2.40ms)"
featured: true
draft: false
metrics:
  - "单帧体素更新耗时 < 2.4ms（示例占位指标）"
  - "私有仓示例：repoUrl 与 demoUrl 为空时自动隐藏入口按钮"
---

## 私有项目展示边界示例

本项目用于演示当项目为私有工程且 `repoUrl` 与 `demoUrl` 均为空字符串时，列表卡片与详情页不会渲染空链接或失效按钮。
