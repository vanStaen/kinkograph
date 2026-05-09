const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyPlugin = require("copy-webpack-plugin");
const webpack = require("webpack");
const path = require("path");

module.exports = {
  devtool: "source-map",
  devServer: {
    historyApiFallback: true,
    port: 9000,
    liveReload: true,
    hot: false,
  },
  entry: { index: "./src/index.js" },
  mode: "development",
  output: {
    path: path.resolve(__dirname, "build"),
    publicPath: '/',
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: "./public/index.html",
    }),
    new webpack.DefinePlugin({
      "process.env.API_URL": JSON.stringify("http://localhost:5009"),
      "process.env.API_URL_UPLOAD": JSON.stringify("http://localhost:5009/pictures"),
      "process.env.PROD": false,
    }),
    new CopyPlugin({
      patterns: [
        { from: "public/black-heart-shaped.png" },
        { from: "public/white-heart-128.png" },
        { from: "public/white-heart-512.png" },
        { from: "public/manifest.webmanifest" },
      ],
    }),
  ],
  resolve: {
    extensions: ["*", ".js", ".jsx", ".tsx", ".ts"],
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
        use: ["file-loader"],
      },
    ],
  },
};
