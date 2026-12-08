const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyPlugin = require("copy-webpack-plugin");
const webpack = require("webpack");
const path = require("path");

// Usage: `webpack --mode development|production` (see package.json scripts).
module.exports = (_env, argv) => {
  const isProd = argv.mode === "production";
  const apiUrl = isProd ? "https://kinkograph.com" : "http://localhost:5009";

  return {
    mode: isProd ? "production" : "development",
    devtool: "source-map",
    devServer: {
      historyApiFallback: true,
      port: 9000,
    },
    entry: isProd
      ? { index: "./src/index.tsx", sw: "./src/sw.ts" }
      : { index: "./src/index.tsx" },
    output: {
      path: path.resolve(__dirname, "build"),
      publicPath: "/",
      clean: true,
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: "./public/index.html",
        // The service worker bundle must not be injected in the page.
        chunks: ["index"],
      }),
      new webpack.DefinePlugin({
        "process.env.API_URL": JSON.stringify(apiUrl),
        "process.env.API_URL_UPLOAD": JSON.stringify(`${apiUrl}/pictures`),
        "process.env.PROD": JSON.stringify(isProd),
      }),
      new CopyPlugin({
        patterns: [
          { from: "public/black-heart-shaped.png" },
          { from: "public/white-heart-128.png" },
          { from: "public/white-heart-512.png" },
          { from: "public/manifest.webmanifest" },
          { from: "public/robots.txt" },
        ],
      }),
    ],
    resolve: {
      extensions: [".ts", ".tsx", ".js", ".jsx"],
      alias: {
        "@components": path.resolve(__dirname, "src/component/"),
        "@pages": path.resolve(__dirname, "src/pages/"),
        "@store": path.resolve(__dirname, "src/store/"),
        "@helpers": path.resolve(__dirname, "src/helpers/"),
        "@lib": path.resolve(__dirname, "src/lib/"),
        "@img": path.resolve(__dirname, "src/img/"),
        "@api": path.resolve(__dirname, "src/store/calls/"),
      },
    },
    module: {
      rules: [
        {
          test: /\.(j|t)sx?$/,
          exclude: /node_modules/,
          loader: require.resolve("babel-loader"),
        },
        {
          test: /\.css$/,
          use: ["style-loader", "css-loader"],
        },
        {
          test: /\.less$/,
          use: ["style-loader", "css-loader", "less-loader"],
        },
        {
          test: /\.(jpe?g|png|gif|svg)$/i,
          type: "asset/resource",
        },
      ],
    },
  };
};
