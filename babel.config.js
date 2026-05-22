module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      [
        'module-resolver',
        {
          root: ['./'],
          alias: {
            '@': './src',
          },
          extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
        },
      ],
      // Reanimated 4 worklets babel plugin — MUST be the last entry in `plugins`.
      // In Reanimated 4 the worklets transform moved to its own package
      // (`react-native-worklets/plugin`); in v3 it was `react-native-reanimated/plugin`.
      'react-native-worklets/plugin',
    ],
  };
};
