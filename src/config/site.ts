export interface ExperienceEntry {
  period: string;
  role: string;
  organization: string;
  highlights: string[];
}

export interface SiteConfig {
  brand: string;
  title: string;
  description: string;
  siteUrl: string;
  gatePath: string;
  vaultPath: string;
  vaultCiphertextPath: string;
  autoLockHiddenMs: number;
  hero: {
    eyebrow: string;
    nightEyebrow: string;
    headlineLines: [string, string, string];
    nightHeadlineLines: [string, string, string];
    identityLine: string;
    technicalFocus: string;
  };
  experience: ExperienceEntry[];
  whoami: {
    handle: string;
    role: string;
    location: string;
    focus: string[];
  };
  contact: {
    email: string;
    githubUrl: string;
    githubLabel: string;
    copyrightOwner: string;
  };
  writingHomeLimit: number;
  analytics: {
    cloudflareBeaconToken: string;
  };
  waline: {
    serverUrl: string;
  };
}

export const siteConfig: SiteConfig = {
  brand: 'Bandiera',
  title: 'Bandiera — Personal Archive & Engineering Notes',
  description:
    '个人展示与双轨写作归档：工程系统、底层技术笔记与随笔。（当前为示例占位配置，上线前请替换为真实个人资料）',
  siteUrl: import.meta.env.SITE || 'https://bandiera.example',
  gatePath: '/suture',
  vaultPath: '/subcutis',
  vaultCiphertextPath: '/subcutis-vault.enc.json',
  autoLockHiddenMs: 5 * 60 * 1000,
  hero: {
    eyebrow: 'PERSONAL ARCHIVE',
    nightEyebrow: 'NIGHT COVER // SECOND SKIN',
    headlineLines: ['Noon', 'without', 'end.'],
    nightHeadlineLines: ['Worn too', 'close to', 'the skin.'],
    identityLine: '[PLACEHOLDER: 站长姓名] · Systems & Infrastructure Engineer',
    technicalFocus:
      '[PLACEHOLDER] 分布式计算、具身智能底层工具链与高性能系统工程。（待替换为真实方向）',
  },
  experience: [
    {
      period: '2024 — PRESENT',
      role: '[PLACEHOLDER] Senior Systems Engineer',
      organization: '[待替换组织名称]',
      highlights: [
        '负责高吞吐异构计算调度与低延迟数据管线重构（示例条目，待替换为真实履历）。',
        '建立端到端性能基线与确定性回放验证体系。',
      ],
    },
    {
      period: '2022 — 2024',
      role: '[PLACEHOLDER] Robotics & Runtime Engineer',
      organization: '[待替换研发团队]',
      highlights: [
        '主导 C++ / ROS 2 实时感知中间件优化与嵌入式部署。',
        '设计离线标定与自动化回归测试工作流。',
      ],
    },
    {
      period: '2020 — 2022',
      role: '[PLACEHOLDER] Software Engineer',
      organization: '[待替换机构]',
      highlights: [
        '构建跨平台 CLI 工具、静态分析器及可视化诊断面板。',
      ],
    },
  ],
  whoami: {
    handle: 'bandiera [placeholder]',
    role: 'Systems / Robotics / Compiler Tooling Engineer',
    location: 'Shanghai / Remote [Placeholder]',
    focus: ['C++20', 'Rust', 'TypeScript', 'CUDA', 'Distributed Systems'],
  },
  contact: {
    email: 'hello@bandiera.example',
    githubUrl: 'https://github.com/bandiera-placeholder',
    githubLabel: 'github.com/bandiera-placeholder',
    copyrightOwner: 'Bandiera [Placeholder]',
  },
  writingHomeLimit: 5,
  analytics: {
    cloudflareBeaconToken: import.meta.env.PUBLIC_CF_BEACON_TOKEN || '',
  },
  waline: {
    serverUrl: import.meta.env.PUBLIC_WALINE_SERVER_URL || '',
  },
};
