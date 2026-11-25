---
title: "[PLACEHOLDER] Web Crypto PBKDF2 与静态密文隔离实践"
description: "验证第二篇技术笔记、日期排序与多标签筛选行为（占位示例）。"
pubDate: 2026-11-12
category: "tech"
tags: ["WebCrypto", "Security", "Astro"]
draft: false
---

## 本地离线加密与 AAD 绑定

在静态站点托管场景下，将密钥派生与认证附加数据（AAD）校验集中在纯客户端与离线构建前处理，可以确保托管仓库仅留存密文封套。

```ts
export async function verifyTag(key: CryptoKey, iv: Uint8Array, aad: Uint8Array, ct: Uint8Array) {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 }, key, ct);
}
```

### 中英混排段落对齐测试

在真实项目与技术笔记中，中文汉字、英文缩写（如 `AES-256-GCM`、`Cloudflare Pages`）与行内代码混排时，行高和字号需要保持稳定克制。
