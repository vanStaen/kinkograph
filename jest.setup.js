import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";

// jsdom does not provide these, but react-router v7 needs them.
Object.assign(globalThis, { TextEncoder, TextDecoder });
