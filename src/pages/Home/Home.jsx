import React from "react";
import { observer } from "mobx-react";

import { Gallery } from "../Gallery/Gallery";

export const Home = observer(() => {
  return <Gallery />;
});
