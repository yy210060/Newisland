const courts = {
  soochow: [-7, 4.8, 3.8, 3.2, '#c4ac8a', 'campus'],
  gender: [3.2, 3.4, 4.3, 3.1, '#c1a597', 'circle'],
  justice: [-4.7, 2.9, 4, 3.4, '#b6b4ad', 'benches'],
  migration: [-3.4, 2.9, 3.6, 2.7, '#bba687', 'cargo'],
  disability: [2.8, 3.8, 5, 3.1, '#9fadaa', 'tactile'],
  children: [-3.9, 1.7, 4, 3.4, '#bd9f80', 'play'],
  expression: [-3.1, 3.3, 4.2, 3.3, '#b08e79', 'stage'],
  labor: [-2.75, 2.8, 4.2, 3.5, '#aaa89a', 'cargo'],
  indigenous: [3.3, 3.25, 4.4, 3.4, '#b49b77', 'circle'],
  housing: [-3.5, 2.7, 3.4, 3.2, '#b9af8d', 'beds'],
  environment: [-.85, 4.4, 3.5, 3.1, '#a5a983', 'beds'],
  'airport-island': [-2.3, 1.12, 6, 2.65, '#9da7a0', 'apron'],
  'learning-island': [-4.4, 3.7, 3.8, 3.5, '#a29b85', 'play'],
  'leisure-island': [1.7, 1.9, 5.0, 2.6, '#bba483', 'benches'],
  'civic-services-island': [.20, 6.13, 8.2, 3.1, '#949d91', 'apron'],
  'mall-island': [2.5, 1.95, 3.5, 3.7, '#aaad9b', 'tactile'],
  'housing-services-island': [-1.8, 4.95, 4.0, 3.2, '#ab9b83', 'beds'],
  'harbor-island': [0, 1.55, 3.6, .75, '#ae8e69', 'apron'],
  plaza: [-2.9, 2.35, 3.6, 1.95, '#c2a98a', 'benches']
};

export const staffPlots = Object.entries(courts).filter(([, plot]) => !['apron', 'cargo'].includes(plot.at(-1)))
  .map(([island, [x, z, w, d]]) => ({ island, x: x + w * .27, z: z - d * .30 }));
