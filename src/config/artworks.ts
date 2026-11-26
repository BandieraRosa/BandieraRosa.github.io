export interface HotspotRect {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface ArtworkMetadata {
  id: 'icarus' | 'ixion' | 'nessus' | 'subcutis-closeup';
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

export const artworks: Record<ArtworkMetadata['id'], ArtworkMetadata> = {
  icarus: {
    id: 'icarus',
    title: 'Icarus, from "The Four Disgracers"',
    artist: 'Hendrick Goltzius (after Cornelis Cornelisz van Haarlem)',
    date: '1588',
    collection: 'The Metropolitan Museum of Art',
    accessionNumber: '53.601.338(4)',
    sourceUrl: 'https://www.metmuseum.org/art/collection/search/343580',
    license: 'Public Domain (Met Open Access)',
    masterSha256: '49ea69ad291501d1bfd27b7c8bf2a0d6b91395a085dd8799062eccaec8ab642b',
    captionShort: 'ICARUS / 1588',
    alt: 'Hendrick Goltzius 1588 年铜版画《Icarus》（Luminous Granular Plate 亮部颗粒版），兼具精细雕线锐度与细密象牙白高光颗粒，阴影直接溶入朱砂底色，呈现失重坠落的伊卡洛斯。',
    aspectRatio: '1320 / 1380',
    desktopHotspot: { leftPct: 25, topPct: 17, widthPct: 11, heightPct: 11 },
    mobileHotspot: { leftPct: 25, topPct: 19, widthPct: 12, heightPct: 13 },
  },
  ixion: {
    id: 'ixion',
    title: 'Ixion, from "The Four Disgracers"',
    artist: 'Hendrick Goltzius (after Cornelis Cornelisz van Haarlem)',
    date: '1588',
    collection: 'The Metropolitan Museum of Art',
    accessionNumber: '53.601.338(65)',
    sourceUrl: 'https://www.metmuseum.org/art/collection/search/343582',
    license: 'Public Domain (Met Open Access)',
    masterSha256: '601d08f19c0795a9f8226db7123880502b8ea673d79c79a46f6ced619bc54e32',
    captionShort: 'IXION / 1588',
    alt: 'Hendrick Goltzius 1588 年完整圆形铜版画《伊克西翁》（Ixion），保留外圈拉丁题字与翻涌云烟中倒坠的人体。',
    aspectRatio: '1 / 1',
  },
  nessus: {
    id: 'nessus',
    title: 'Hercules and Cacus',
    artist: 'Hendrick Goltzius',
    date: '1588',
    collection: 'The Cleveland Museum of Art',
    accessionNumber: '1975.60',
    sourceUrl: 'https://www.clevelandart.org/art/1975.60',
    license: 'Public Domain (CMA Open Access)',
    masterSha256: 'f0874cf9808367be71bac0beb9ce98643b1c6de0c438b5af3c2c7801e6beff21',
    captionShort: 'HERCULES & CACUS / 1588',
    alt: 'Hendrick Goltzius 1588 年明暗木刻版画《赫拉克勒斯与卡库斯》（Hercules and Cacus），银骨白高光与暗红中间调从炭黑夜底中直接浮现，描绘赫拉克勒斯高举木棒镇压烈焰中挣扎的卡库斯。',
    aspectRatio: '2040 / 3080',
    desktopHotspot: { leftPct: 42, topPct: 41, widthPct: 15, heightPct: 13 },
    mobileHotspot: { leftPct: 41, topPct: 40, widthPct: 16, heightPct: 15 },
  },
  'subcutis-closeup': {
    id: 'subcutis-closeup',
    title: 'Hercules and Cacus detail — Cacus in cavern flames',
    artist: 'Hendrick Goltzius (derivative close-up)',
    date: '1588',
    collection: 'The Cleveland Museum of Art',
    accessionNumber: '1975.60',
    sourceUrl: 'https://www.clevelandart.org/art/1975.60',
    license: 'Public Domain (CMA Open Access)',
    masterSha256: 'f0874cf9808367be71bac0beb9ce98643b1c6de0c438b5af3c2c7801e6beff21',
    captionShort: 'SUBCUTIS // DETAIL',
    alt: '经数字印刷抖动处理（支持 Bayer / Atkinson / Stochastic 预设）的《赫拉克勒斯与卡库斯》卡库斯烈焰挣扎与肌理特写。',
    aspectRatio: '360 / 504',
  },
};
