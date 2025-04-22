const path = require('path');
const TerserPlugin = require('terser-webpack-plugin');
const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');

module.exports = {
  mode: 'production',
  entry: {
    'background-core': './background-core.js',
    popup: './popup.js',
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
    chunkFilename: 'chunks/[name].[contenthash].js'
  },
  optimization: {
    minimizer: [new TerserPlugin({
      terserOptions: {
        compress: {
          ecma: 2020,
          passes: 2,
          drop_console: true,
        },
        mangle: true,
      },
    })],
    splitChunks: {
      chunks: 'all',
      maxInitialRequests: 30,
      maxAsyncRequests: 50,
      minSize: 20000,
      cacheGroups: {
        vendors: {
          test: /[\\/]node_modules[\\/]/,
          priority: -10,
          reuseExistingChunk: true,
        },
        crypto: {
          test: /[\\/]crypto[\\/]|[\\/]openpgp[\\/]/,
          name: 'crypto',
          priority: 20,
          reuseExistingChunk: true,
        },
        tor: {
          test: /[\\/]tor[\\/]/,
          name: 'tor',
          priority: 15,
          reuseExistingChunk: true,
          enforce: true,
        },
        tensorflow: {
          test: /[\\/]tensorflow[\\/]/,
          name: 'tensorflow',
          priority: 30,
          reuseExistingChunk: true,
          enforce: true,
        }
      },
    },
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
    fallback: {
      "crypto": false,
      "stream": false,
      "path": false,
      "fs": false
    }
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        }
      },
      {
        test: /\.wasm$/,
        type: 'asset/resource',
        generator: {
          filename: 'wasm/[name].[hash][ext]'
        }
      },
    ],
  },
  plugins: [
    new CleanWebpackPlugin(),
    new CopyWebpackPlugin({
      patterns: [
        { from: 'manifest.json', to: '' },
        { from: 'icons', to: 'icons' },
        { from: 'popup.html', to: '' },
        { from: 'styles.css', to: '' },
        { 
          from: 'content-scripts',
          to: 'content-scripts',
          globOptions: {
            ignore: ['**/*.ts']
          }
        },
        {
          from: 'js',
          to: 'js',
          globOptions: {
            ignore: ['**/*.ts']
          }
        },
        {
          from: 'lib',
          to: 'lib',
          noErrorOnMissing: true
        }
      ],
    }),
    // Uncomment for build analysis
    // new BundleAnalyzerPlugin(),
  ],
  // Don't bundle these dependencies
  externals: {
    'webextension-polyfill': 'browser',
  },
}; 