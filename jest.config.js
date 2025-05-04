export default {
  // The root directory that Jest should scan for tests and modules
  rootDir: '.',

  // The test environment that will be used for testing
  testEnvironment: 'node',

  // A list of paths to directories that Jest should use to search for files in
  roots: ['<rootDir>/tests'],

  // The glob patterns Jest uses to detect test files
  testMatch: ['**/*.test.js'],

  // An array of regexp pattern strings that are matched against all test paths
  testPathIgnorePatterns: ['/node_modules/'],

  // An array of regexp pattern strings that are matched against all source paths
  transformIgnorePatterns: ['/node_modules/'],

  // Automatically clear mock calls and instances between every test
  clearMocks: true,

  // Indicates whether each individual test should be reported during the run
  verbose: true,

  // A map from regular expressions to module names that allow to stub out resources
  moduleNameMapper: {
    '^@sneaky-peaky/decentralized-ct$': '<rootDir>/js/decentralized-ct',
    '^@sneaky-peaky/post-quantum$': '<rootDir>/js/post-quantum'
  },

  // A list of paths to modules that run some code to configure or set up the testing environment
  setupFiles: ['<rootDir>/tests/setup.js'],

  // The maximum number of workers used to run your tests
  maxWorkers: 1,

  // Indicates whether the coverage information should be collected while executing the test
  collectCoverage: false,

  // The directory where Jest should output its coverage files
  coverageDirectory: 'coverage',

  // An array of regexp pattern strings used to skip coverage collection
  coveragePathIgnorePatterns: ['/node_modules/'],

  // A list of reporter names that Jest uses when writing coverage reports
  coverageReporters: ['text', 'lcov'],

  // An object that configures minimum threshold enforcement for coverage results
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },

  // Transform files with babel-jest
  transform: {
    '^.+\\.(js|jsx|ts|tsx)$': 'babel-jest'
  },

  // Babel configuration
  globals: {
    'ts-jest': {
      useESM: true
    }
  }
}; 