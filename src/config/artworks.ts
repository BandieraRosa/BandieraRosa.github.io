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
    alt: 'Hendrick Goltzius 1588 年铜版画《伊卡洛斯》（Icarus）局部，以朱砂单色线稿印于象牙白版面，呈现失重坠落的人体与右上角太阳射线。',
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
    title: 'Lichas Bringing the Garment of Nessus to Hercules, from "The Labors of Hercules"',
    artist: 'Sebald Beham',
    date: '1542',
    collection: 'The Metropolitan Museum of Art',
    accessionNumber: '17.3.476',
    sourceUrl: 'https://www.metmuseum.org/art/collection/search/415099',
    license: 'Public Domain (Met Open Access)',
    masterSha256: '744e86f61c096d84d2ddcd024764b9dac309b2ef4e9ebed047905377c729d882',
    captionShort: 'SHIRT OF NESSUS / 1542',
    alt: 'Sebald Beham 1542 年铜版画《Lichas Bringing the Garment of Nessus to Hercules》，炭黑、暗红阴影与银骨白高光校样，描绘使者利卡斯在柱廊前将涅索斯毒衫呈递给赫拉克勒斯。',
    aspectRatio: '2978 / 2016',
    desktopHotspot: { leftPct: 45, topPct: 46, widthPct: 11, heightPct: 13 },
    mobileHotspot: { leftPct: 44, topPct: 45, widthPct: 13, heightPct: 15 },
  },
  'subcutis-closeup': {
    id: 'subcutis-closeup',
    title: 'Shirt of Nessus detail — Lichas presenting the poisoned garment',
    artist: 'Sebald Beham (derivative close-up)',
    date: '1542',
    collection: 'The Metropolitan Museum of Art',
    accessionNumber: '17.3.476',
    sourceUrl: 'https://www.metmuseum.org/art/collection/search/415099',
    license: 'Public Domain (Met Open Access)',
    masterSha256: '744e86f61c096d84d2ddcd024764b9dac309b2ef4e9ebed047905377c729d882',
    captionShort: 'SUBCUTIS // DETAIL',
    alt: '经数字印刷抖动处理（支持 Bayer / Atkinson / Stochastic 预设）的《涅索斯之衫》呈递与领口衣褶局部特写。',
    aspectRatio: '360 / 504',
  },
};
