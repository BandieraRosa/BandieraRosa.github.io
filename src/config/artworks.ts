export interface HotspotRect {
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

export interface ArtworkMetadata {
  id: 'icarus' | 'ixion' | 'laocoon' | 'subcutis-closeup';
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
  laocoon: {
    id: 'laocoon',
    title: 'Laocoön and his sons being attacked by serpents',
    artist: 'Marco Dente',
    date: 'ca. 1515–1527',
    collection: 'The Metropolitan Museum of Art',
    accessionNumber: '49.97.122',
    sourceUrl: 'https://www.metmuseum.org/art/collection/search/343592',
    license: 'Public Domain (Met Open Access)',
    masterSha256: 'a0a563e314baef1e68e178d06101653618b21564ca7bf81b0ef6187dff0159d8',
    captionShort: 'LAOCOÖN / CA. 1520',
    alt: 'Marco Dente 约 1515–1527 年铜版画《拉奥孔》，低明度银骨白与炭黑双色校样，呈现被长蛇紧箍挣扎的躯干。',
    aspectRatio: '2570 / 3175',
    desktopHotspot: { leftPct: 55, topPct: 50, widthPct: 11, heightPct: 11 },
    mobileHotspot: { leftPct: 54, topPct: 49, widthPct: 13, heightPct: 12 },
  },
  'subcutis-closeup': {
    id: 'subcutis-closeup',
    title: 'Laocoön detail — Arm and hand gripping coil',
    artist: 'Marco Dente (derivative close-up)',
    date: 'ca. 1515–1527',
    collection: 'The Metropolitan Museum of Art',
    accessionNumber: '49.97.122',
    sourceUrl: 'https://www.metmuseum.org/art/collection/search/343592',
    license: 'Public Domain (Met Open Access)',
    masterSha256: 'a0a563e314baef1e68e178d06101653618b21564ca7bf81b0ef6187dff0159d8',
    captionShort: 'SUBCUTIS // DETAIL',
    alt: '经 Bayer 4×4 有序抖动处理的《拉奥孔》手臂与紧握蛇身特写。',
    aspectRatio: '360 / 504',
  },
};
