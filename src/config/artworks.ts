export interface HotspotRect {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface ArtworkMetadata {
  id: "icarus" | "ixion" | "infinity" | "nessus" | "subcutis-aflame";
  title: string;
  artist: string;
  date: string;
  collection: string;
  accessionNumber: string;
  sourceUrl: string;
  license: string;
  masterSha256: string;
  captionShort: string;
  alt: string;
  aspectRatio: string;
  desktopHotspot?: HotspotRect;
  mobileHotspot?: HotspotRect;
}

export const artworks: Record<ArtworkMetadata["id"], ArtworkMetadata> = {
  icarus: {
    id: "icarus",
    title: 'Icarus, from "The Four Disgracers"',
    artist: "Hendrick Goltzius (after Cornelis Cornelisz van Haarlem)",
    date: "1588",
    collection: "The Metropolitan Museum of Art",
    accessionNumber: "53.601.338(4)",
    sourceUrl: "https://www.metmuseum.org/art/collection/search/343580",
    license: "Public Domain (Met Open Access)",
    masterSha256:
      "49ea69ad291501d1bfd27b7c8bf2a0d6b91395a085dd8799062eccaec8ab642b",
    captionShort: "ICARUS / 1588",
    alt: "Hendrick Goltzius 1588 年铜版画《Icarus》（Luminous Granular Plate 亮部颗粒版），兼具精细雕线锐度与细密象牙白高光颗粒，阴影直接溶入朱砂底色，呈现失重坠落的伊卡洛斯。",
    aspectRatio: "1320 / 1380",
    desktopHotspot: { leftPct: 25, topPct: 17, widthPct: 11, heightPct: 11 },
    mobileHotspot: { leftPct: 25, topPct: 19, widthPct: 12, heightPct: 13 },
  },
  ixion: {
    id: "ixion",
    title: 'Ixion, from "The Four Disgracers"',
    artist: "Hendrick Goltzius (after Cornelis Cornelisz van Haarlem)",
    date: "1588",
    collection: "The Metropolitan Museum of Art",
    accessionNumber: "53.601.338(65)",
    sourceUrl: "https://www.metmuseum.org/art/collection/search/343582",
    license: "Public Domain (Met Open Access)",
    masterSha256:
      "601d08f19c0795a9f8226db7123880502b8ea673d79c79a46f6ced619bc54e32",
    captionShort: "IXION / 1588",
    alt: "Hendrick Goltzius 1588 年完整圆形铜版画《伊克西翁》（Ixion），保留外圈拉丁题字与翻涌云烟中倒坠的人体。",
    aspectRatio: "1 / 1",
  },
  infinity: {
    id: "infinity",
    title:
      'The Eye, Like a Strange Balloon, Mounts toward Infinity, from "To Edgar Poe"',
    artist: "Odilon Redon",
    date: "1882",
    collection: "Public Domain Image Archive",
    accessionNumber: "MA-117159",
    sourceUrl:
      "https://pdimagearchive.org/images/a40d9c0b-7392-4fc0-8a1c-a773885c9094/",
    license: "Public Domain",
    masterSha256:
      "6a1f1dfe4464c37196452430fac1a6fd6728de2a88c940bdffb3043d0a832f8f",
    captionShort: "TOWARD INFINITY / 1882",
    alt: "Odilon Redon 1882 年石版画《眼睛像奇怪的气球般升向无限》（Lunar Print 连续灰阶校样），保留眼球、悬索吊篮、地平线与云雾微光并自然融入深黑夜底。",
    aspectRatio: "1372 / 1844",
  },
  nessus: {
    id: "nessus",
    title: "Hercules and Cacus",
    artist: "Hendrick Goltzius",
    date: "1588",
    collection: "The Cleveland Museum of Art",
    accessionNumber: "1975.60",
    sourceUrl: "https://www.clevelandart.org/art/1975.60",
    license: "Public Domain (CMA Open Access)",
    masterSha256:
      "f0874cf9808367be71bac0beb9ce98643b1c6de0c438b5af3c2c7801e6beff21",
    captionShort: "HERCULES & CACUS / 1588",
    alt: "Hendrick Goltzius 1588 年明暗木刻版画《赫拉克勒斯与卡库斯》（Hercules and Cacus），银骨白高光与暗红中间调从炭黑夜底中直接浮现，描绘赫拉克勒斯高举木棒镇压烈焰中挣扎的卡库斯。",
    aspectRatio: "2040 / 3080",
    desktopHotspot: { leftPct: 42, topPct: 41, widthPct: 15, heightPct: 13 },
    mobileHotspot: { leftPct: 41, topPct: 40, widthPct: 16, heightPct: 15 },
  },
  "subcutis-aflame": {
    id: "subcutis-aflame",
    title: 'Everywhere Eyeballs Are Aflame, from "To Gustave Flaubert"',
    artist: "Odilon Redon",
    date: "1888",
    collection: "The Cleveland Museum of Art",
    accessionNumber: "1927.477.10",
    sourceUrl: "https://www.clevelandart.org/art/1927.477.10",
    license: "Public Domain (CMA Open Access)",
    masterSha256:
      "c7181cb11be37594dbcadb84ce208b1db9fe5f9bd254385c156cc46a6812df78",
    captionShort: "EVERYWHERE EYEBALLS ARE AFLAME / 1888",
    alt: "Odilon Redon 1888 年石版画《燃烧的眼球》（Spectral Print 连续灰阶扉页主视觉），保留石版碳粉粗粒质感、局部高光与深黑空间，未加动态抖动或红色发光效果。",
    aspectRatio: "2408 / 3128",
  },
};
