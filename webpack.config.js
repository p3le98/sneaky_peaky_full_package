const path = require('path');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const TerserPlugin = require('terser-webpack-plugin');
const BundleAnalyzerPlugin = require('webpack-bundle-analyzer').BundleAnalyzerPlugin;
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CompressionPlugin = require('compression-webpack-plugin');
const webpack = require('webpack');

// Define environment-specific configurations
const isProduction = process.env.NODE_ENV === 'production';
const analyzeBundle = process.env.ANALYZE === 'true';
const buildTier = process.env.BUILD_TIER || 'essential';

// Set up entry points based on security tier
const getEntryPoints = (tier) => {
  const common = {
    'background': './background.js',
    'background-core': './background-core.js',
    'popup': './popup.js',
  };

  if (tier === 'enhanced') {
    return {
      ...common,
      'time-variance': './js/crypto/time-variance.js'
    };
  }

  if (tier === 'maximum') {
    return {
      ...common,
      'time-variance': './js/crypto/time-variance.js',
      'tor-service': './js/network/tor-service.js',
      'tensorflow-analysis': './js/analysis/tensorflow-analysis.js'
    };
  }

  return common;
};

const entry = getEntryPoints(buildTier);

// Configure plugins based on tier
const getPlugins = (tier) => {
  const basePlugins = [
    new CleanWebpackPlugin(),
    new MiniCssExtractPlugin({
      filename: 'css/[name].[contenthash:8].css',
    }),
    new CopyWebpackPlugin({
      patterns: [
        { 
          from: 'manifest.json',
          to: '[name][ext]',
          noErrorOnMissing: true
        },
        { 
          from: 'icons/*.{png,svg}',
          to: '[path][name][ext]',
          noErrorOnMissing: true 
        },
        {
          from: '_locales/**/*',
          to: '[path][name][ext]',
          noErrorOnMissing: true
        },
        { 
          from: '*.html',
          to: '[name][ext]',
          noErrorOnMissing: true
        },
        {
          from: 'styles.css',
          to: '[name][ext]',
          noErrorOnMissing: true
        }
      ]
    })
  ];

  // Add tier-specific patterns
  const tierPatterns = {
    essential: [
      {
        from: 'js/crypto/core/**/*',
        to: '[path][name][ext]'
      },
      {
        from: 'wasm/crypto.wasm',
        to: '[path][name][ext]'
      },
      {
        from: 'wasm/memory-encryption.wasm',
        to: '[path][name][ext]'
      }
    ],
    enhanced: [
      {
        from: 'js/crypto/{core,enhanced}/**/*',
        to: '[path][name][ext]'
      },
      {
        from: 'wasm/{crypto,memory-encryption}.wasm',
        to: '[path][name][ext]'
      }
    ],
    maximum: [
      {
        from: 'js/**/*',
        to: '[path][name][ext]'
      },
      {
        from: 'wasm/**/*.wasm',
        to: '[path][name][ext]'
      }
    ]
  };

  basePlugins[1].patterns.push(...tierPatterns[tier]);

  if (analyzeBundle) {
    basePlugins.push(new BundleAnalyzerPlugin());
  }

  if (isProduction) {
    basePlugins.push(
      new CompressionPlugin({
        algorithm: 'gzip',
        test: /\.(js|css|html|svg)$/,
        threshold: 10240,
        minRatio: 0.8,
      })
    );
  }

  return basePlugins;
};

const plugins = getPlugins(buildTier);

// Configure optimization based on tier
const getOptimization = (tier) => {
  const baseOptimization = {
    minimize: isProduction,
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          parse: {
            ecma: 8,
          },
          compress: {
            ecma: 5,
            warnings: false,
            comparisons: false,
            inline: 2,
            drop_console: isProduction,
            drop_debugger: isProduction,
            pure_funcs: isProduction ? ['console.log', 'console.info', 'console.debug'] : [],
          },
          mangle: {
            safari10: true,
          },
          output: {
            ecma: 5,
            comments: false,
            ascii_only: true,
          },
        },
        extractComments: false,
        parallel: true,
      }),
      new CssMinimizerPlugin(),
    ],
    splitChunks: {
      chunks: 'all',
      minSize: 20000,
      minRemainingSize: 0,
      minChunks: 1,
      maxAsyncRequests: 30,
      maxInitialRequests: 30,
      enforceSizeThreshold: 50000,
      cacheGroups: {
        defaultVendors: {
          test: /[\\/]node_modules[\\/]/,
          name: 'vendors',
          chunks: 'all',
          priority: -10,
        },
        crypto: {
          test: /[\\/]js[\\/]crypto[\\/]/,
          name: (module, chunks, cacheGroupKey) => {
            const moduleFileName = module.identifier().split('/').pop().replace(/\.[^/.]+$/, '');
            return `crypto.${moduleFileName}`;
          },
          chunks: 'async',
          priority: 20,
        },
        components: {
          test: /[\\/]js[\\/]components[\\/]/,
          name: 'components',
          chunks: 'async',
          minChunks: 2,
          priority: 10,
        }
      },
    }
  };

  // Add tier-specific optimizations
  if (tier === 'maximum') {
    baseOptimization.splitChunks.cacheGroups.tensorflow = {
      test: /[\\/]js[\\/]tensorflow[\\/]/,
      name: 'tensorflow',
      chunks: 'async',
      priority: 30,
    };
    baseOptimization.splitChunks.cacheGroups.tor = {
      test: /[\\/]js[\\/]network[\\/]tor[\\/]/,
      name: 'tor',
      chunks: 'async',
      priority: 25,
    };
  }

  return baseOptimization;
};

const optimization = getOptimization(buildTier);

module.exports = {
  mode: isProduction ? 'production' : 'development',
  entry: './src/index.tsx',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'bundle.js',
  },
  devtool: isProduction ? false : 'eval-source-map',
  devServer: {
    static: {
      directory: path.join(__dirname, 'public'),
    },
    compress: true,
    port: 3000,
    hot: true,
  },
  plugins,
  optimization,
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader'],
      },
    ],
  },
  resolve: {
    extensions: ['.ts', '.tsx', '.js', '.jsx'],
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  }
}; 