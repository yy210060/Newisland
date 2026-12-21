// Main ground, public square, path, [ground finish, walk finish, accent, scale, angle] and preferred public-space plot.
// Coordinates are local to each island, facing the public side of the landmark.
export const districtDesigns = {
  soochow: ['東吳人權學程', '#b94c37', '#f0cf96', '#eac292', ['weave', 'ashlar', '#ffab62', 1.02, 0], [-5.6, 5.1, 4.2, 2.1]],
  gender: ['性別平等島', '#c84589', '#ed937c', '#f6c4ae', ['confetti', 'diamond', '#ffe1af', 1.20, 15], [3.8, 3.5, 3.9, 2.0]],
  justice: ['司法正義島', '#59699a', '#d2d5e4', '#e9dbb7', ['slate', 'panel', '#adc2e0', 1.15, 0], [-4.9, 3.4, 3.85, 2.15]],
  'transitional-justice': ['轉型正義島', '#6c7974', '#c4c4b4', '#dcd5bd', ['ashlar', 'slate', '#a6aaa1', 1.45, 0], [.20, 1.68, 2.8, 1.52]],
  migration: ['遷徙共融島', '#218984', '#48b8ac', '#e4a14b', ['diamond', 'weave', '#7cdbbc', .94, 0], [-3.8, 3.7, 3.3, 2.15]],
  disability: ['障礙平權島', '#2c71b4', '#90aee3', '#ffdc68', ['panel', 'tile', '#77bce7', 1.02, 0], [3.5, 4.25, 3.0, 1.95]],
  children: ['兒童權利島', '#eeb22e', '#3fb6a6', '#ffd98c', ['dots', 'weave', '#ef704a', 1.15, 12], [-3.72, 2.8, 3.65, 2.4]],
  expression: ['言論自由島', '#7953a9', '#ee7c66', '#c9a4df', ['tile', 'brick', '#f3b1c3', .95, -12], [-3.85, 4.25, 3.65, 2.6]],
  labor: ['勞動尊嚴島', '#ac5a39', '#834b3d', '#efd063', ['brick', 'weave', '#e9a052', .96, 0], [-3.8, 3.05, 3.75, 2.15]],
  indigenous: ['原民土地島', '#a86d4a', '#b88956', '#c4a56c', ['earth', 'deck', '#dfaa62', 1.03, 0], [3.65, 3.05, 3.7, 2.5]],
  housing: ['居住權利島', '#42937c', '#71b293', '#f2b36d', ['weave', 'tile', '#a2c783', 1.14, 45], [-3.65, 2.9, 3.2, 2.0]],
  environment: ['環境正義島', '#338c54', '#72a94f', '#c9d693', ['grass', 'ashlar', '#8cc968', 1.10, 15], [3.65, -.85, 4.7, 3.2]],
  'airport-island': ['遷徙共融候機島', '#65869d', '#93b1b9', '#59cede', ['panel', 'slate', '#bedddd', 1.47, 0], [-3.0, 7.1, 4.1, 1.95]],
  'care-island': ['醫療與共融島', '#69af9c', '#acd2ae', '#f1e6c8', ['confetti', 'tile', '#dbedba', 1.16, 0], [-6.7, 2.15, 4.25, 2.45]],
  'learning-island': ['教育與運動島', '#367395', '#d97755', '#c0d5d0', ['brick', 'diamond', '#95cbd4', 1.34, 0], [3.45, 7.0, 4.1, 2.0]],
  'leisure-island': ['休閒島', '#b67c47', '#69b4b5', '#e5bc83', ['deck', 'weave', '#ffd28e', 1.1, 0], [-.35, 4.65, 3.7, 2.6]],
  'civic-services-island': ['公共安全島', '#485c77', '#7589a6', '#f2bb5e', ['ashlar', 'brick', '#879ec0', 1.14, 0], [-3.2, 1.05, 4.0, 2.0]],
  'mall-island': ['101 商業與工作島', '#9b496b', '#ad6380', '#edcd91', ['diamond', 'panel', '#f4bd8b', 1.37, 0], [-4.4, 7.1, 5.0, 2.25]],
  'housing-services-island': ['居民住宅島', '#cc7863', '#e49b70', '#f8d8b4', ['tile', 'weave', '#ffcb95', 1.18, 0], [-.1, 2.6, 4.7, 3.1]],
  'harbor-island': ['海灣漁港島', '#a16e47', '#478eaa', '#deb186', ['deck', 'deck', '#efce91', .89, 90], [.88, .36, 1.65, .72]],
  'beach-island': ['人權海灘', '#e3c38e', '#aa8462', '#dcb583', ['sand', 'sand', '#fff1c5', 1, 0], [2.65, -.30, 2.0, 1.3]],
  plaza: ['想法廣場', '#d98437', '#398f97', '#f4c37d', ['weave', 'diamond', '#ffe3a1', .96, 14], [2.0, 1.8, 3.9, 2.5]],
  okinawa: ['潮港海外島', '#b5664d', '#48969a', '#edd5ab', ['brick', 'slate', '#f6ac69', 1.43, 0], [1.2, 4.0, 4.15, 2.25]],
  'promo-island': ['宣傳看板島', '#3f527d', '#3c8293', '#74cad3', ['slate', 'tile', '#68c3cd', .83, 0], [0, 1.24, 7.2, 1.1]]
};

// Kept within the accepted park plot and outside the surrounding walking network.
export const waterCourt = [3.61, -.89, 4.18, 2.72];
