import React from "react";
import ReactDOM from "react-dom/client";
// import "core-js/stable";
// import "regenerator-runtime/runtime";

import { consoleGreetings } from "./helpers/dev/consoleGreetings";
import App from "./App";
import { Loader } from "./component/Loader/Loader";

/* if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.ts").then(() => {
    console.log("Service Worker Registered");
  });
} */

process.env.PROD && consoleGreetings();

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <React.Suspense fallback={<Loader fullscreen />}>
      <App />
    </React.Suspense>
  </React.StrictMode>,
);
