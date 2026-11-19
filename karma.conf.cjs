const ruta = require('node:path');

module.exports = function configurarPruebas(configuracion) {
  configuracion.set({
    frameworks: ['jasmine', 'webpack'],
    files: [
      'tests/configuracion.js', 'tests/**/*.spec.jsx', 'tests/**/*.spec.js',
      { pattern: 'public/**/*', served: true, included: false, watched: false }
    ],
    proxies: { '/imagenes/': '/base/public/imagenes/' },
    preprocessors: {
      'tests/configuracion.js': ['webpack'],
      'tests/**/*.spec.jsx': ['webpack'],
      'tests/**/*.spec.js': ['webpack']
    },
    webpack: {
      mode: 'development',
      devtool: 'inline-source-map',
      output: {
        path: ruta.join(__dirname, 'coverage')
      },
      module: {
        rules: [
          {
            test: /\.jsx?$/,
            exclude: /node_modules/,
            use: {
              loader: 'babel-loader',
              options: {
                presets: [
                  ['@babel/preset-env', { targets: { chrome: '120' } }],
                  ['@babel/preset-react', { runtime: 'automatic' }]
                ],
                plugins: [
                  ['istanbul', { include: ['src/**/*.{js,jsx}'] }]
                ]
              }
            }
          }
        ]
      }
    },
    browsers: ['ChromeHeadless'],
    reporters: ['progress'],
    coverageReporter: {
      dir: ruta.join(__dirname, 'coverage'),
      subdir: '.',
      reporters: [{ type: 'html' }, { type: 'text-summary' }]
    },
    client: {
      jasmine: { random: false }
    },
    autoWatch: true,
    singleRun: false
  });
};
