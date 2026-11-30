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
  brand: "Bandiera",
  title: "Bandiera — Personal Archive & Engineering Notes",
  description:
    "个人展示与双轨写作归档：工程系统、底层技术笔记与随笔。（当前为示例占位配置，上线前请替换为真实个人资料）",
  siteUrl: import.meta.env.SITE || "https://bandierarosa.github.io",
  gatePath: "/suture",
  vaultPath: "/subcutis",
  vaultCiphertextPath: "/subcutis-vault.enc.json",
  autoLockHiddenMs: 5 * 60 * 1000,
  hero: {
    eyebrow: "PERSONAL ARCHIVE",
    nightEyebrow: "NIGHT COVER // SECOND SKIN",
    headlineLines: ["Noon", "without", "end."],
    nightHeadlineLines: ["Worn too", "close to", "the skin."],
    identityLine: "唐志明 / 机器人软件开发",
    technicalFocus: "Placeholder for technical focus",
  },
  experience: [
    {
      period: "2026.8 — 至今",
      role: "算法工程师",
      organization: "海尔 超前研发部门",
      highlights: [],
    },
    {
      period: "2025.9 — 2026.5",
      role: "RoboMaster 算法组成员",
      organization: "青岛大学未来战队",
      highlights: [
        "基于开源 ROS2 自瞄框架进行二次开发与工程化重构",
        "RoboMaster 2026机甲大师超级对抗赛东部赛区十六强",
      ],
    },
    {
      period: "2024 — 2028",
      role: "软件工程 本科",
      organization: "青岛大学",
      highlights: [""],
    },
  ],
  whoami: {
    handle: "bandiera [placeholder]",
    role: "Systems / Robotics / Compiler Tooling Engineer",
    location: "Shanghai / Remote [Placeholder]",
    focus: ["C++20", "Rust", "TypeScript", "CUDA", "Distributed Systems"],
  },
  contact: {
    email: "bandierarosa307@gmail.com",
    githubUrl: "https://github.com/BandieraRosa",
    githubLabel: "BandieraRosa",
    copyrightOwner: "Bandiera",
  },
  writingHomeLimit: 5,
  analytics: {
    cloudflareBeaconToken: import.meta.env.PUBLIC_CF_BEACON_TOKEN || "",
  },
  waline: {
    serverUrl: import.meta.env.PUBLIC_WALINE_SERVER_URL || "",
  },
};
