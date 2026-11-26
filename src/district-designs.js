// Main ground, public square, path, pattern and preferred public-space plot.
// Coordinates are local to each island, facing the public side of the landmark.
export const districtDesigns = {
  soochow: ['東吳人權學程', '#b94c37', '#f0cf96', '#eac292', 'herringbone', [-5.6, 5.1, 4.2, 2.1]],
  gender: ['性別平等島', '#c84589', '#ed937c', '#f6c4ae', 'terrazzo', [3.8, 3.5, 3.9, 2.0]],
  justice: ['司法正義島', '#59699a', '#d2d5e4', '#e9dbb7', 'slate', [-4.9, 3.4, 3.85, 2.15]],
  'transitional-justice': ['轉型正義島', '#6c7974', '#c4c4b4', '#dcd5bd', 'slate', [.20, 1.68, 2.8, 1.52]],
  migration: ['遷徙共融島', '#218984', '#48b8ac', '#e4a14b', 'panel', [-3.8, 3.7, 3.3, 2.15]],
  disability: ['障礙平權島', '#2c71b4', '#90aee3', '#ffdc68', 'terrazzo', [3.5, 4.25, 3.0, 1.95]],
  children: ['兒童權利島', '#eeb22e', '#3fb6a6', '#ffd98c', 'panel', [-3.72, 2.8, 3.65, 2.4]],
  expression: ['言論自由島', '#7953a9', '#ee7c66', '#c9a4df', 'tile', [-3.85, 4.25, 3.65, 2.6]],
  labor: ['勞動尊嚴島', '#ac5a39', '#834b3d', '#efd063', 'brick', [-3.8, 3.05, 3.75, 2.15]],
  indigenous: ['原民土地島', '#a86d4a', '#b88956', '#c4a56c', 'earth', [3.65, 3.05, 3.7, 2.5]],
  housing: ['居住權利島', '#42937c', '#71b293', '#f2b36d', 'tile', [-3.65, 2.9, 3.2, 2.0]],
  environment: ['環境正義島', '#338c54', '#72a94f', '#c9d693', 'porous', [3.65, -.85, 4.7, 3.2]],
  'airport-island': ['遷徙共融候機島', '#65869d', '#93b1b9', '#59cede', 'panel', [-3.0, 7.1, 4.1, 1.95]],
  'care-island': ['醫療與共融島', '#69af9c', '#acd2ae', '#f1e6c8', 'terrazzo', [-6.7, 2.15, 4.25, 2.45]],
  'learning-island': ['教育與運動島', '#367395', '#d97755', '#c0d5d0', 'panel', [3.45, 7.0, 4.1, 2.0]],
  'leisure-island': ['休閒島', '#b67c47', '#69b4b5', '#e5bc83', 'timber', [-.35, 4.65, 3.7, 2.6]],
  'civic-services-island': ['公共安全島', '#485c77', '#7589a6', '#f2bb5e', 'panel', [-3.2, 1.05, 4.0, 2.0]],
  'mall-island': ['101 商業與工作島', '#9b496b', '#ad6380', '#edcd91', 'slate', [-4.4, 7.1, 5.0, 2.25]],
  'housing-services-island': ['居民住宅島', '#cc7863', '#e49b70', '#f8d8b4', 'tile', [-.1, 2.6, 4.7, 3.1]],
  'harbor-island': ['海灣漁港島', '#a16e47', '#478eaa', '#deb186', 'timber', [.88, .36, 1.65, .72]],
  'beach-island': ['人權海灘', '#e3c38e', '#aa8462', '#dcb583', 'sand', [2.65, -.30, 2.0, 1.3]],
  plaza: ['想法廣場', '#d98437', '#398f97', '#f4c37d', 'slate', [2.0, 1.8, 3.9, 2.5]],
  okinawa: ['潮港海外島', '#b5664d', '#48969a', '#edd5ab', 'slate', [1.2, 4.0, 4.15, 2.25]],
  'promo-island': ['宣傳看板島', '#3f527d', '#3c8293', '#74cad3', 'slate', [0, 1.24, 7.2, 1.1]]
};

export const patternCodes = {
  herringbone: 0, terrazzo: 1, slate: 2, panel: 3, tile: 4, rubber: 5,
  brick: 6, earth: 7, porous: 8, timber: 9, asphalt: 10, sand: 11
};

// Kept within the accepted park plot and outside the surrounding walking network.
export const waterCourt = [3.61, -.89, 4.18, 2.72];
