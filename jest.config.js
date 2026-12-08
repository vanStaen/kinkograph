export default {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  moduleNameMapper: {
    "\\.(css|less)$": "identity-obj-proxy",
    "\\.(png|jpg|jpeg|gif|svg)$": "<rootDir>/src/tests/mocks/fileMock.ts",
  },
  transform: {
    // .babelrc does not apply to node_modules: give the ES modules below
    // (see transformIgnorePatterns) their own config
    "/node_modules/.+\\.js$": [
      "babel-jest",
      { presets: ["@babel/preset-env"] },
    ],
    "^.+\\.(js|jsx|ts|tsx)$": "babel-jest",
  },
  // antd and its icons import a few packages published as ES modules only
  transformIgnorePatterns: [
    "/node_modules/(?!(@ant-design/colors|@ant-design/fast-color)/)",
  ],
  testMatch: [
    "**/__tests__/**/*.test.(js|ts|tsx)",
    "**/?(*.)+(spec|test).(js|ts|tsx)",
  ],
  collectCoverageFrom: [
    "src/**/*.{js,jsx,ts,tsx}",
    "!src/index.tsx",
    "!src/sw.ts",
    "!src/lib/**",
  ],
  moduleDirectories: ["node_modules", "src"],
};
