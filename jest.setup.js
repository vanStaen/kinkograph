import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";

// jsdom does not provide these, but react-router v7 needs them.
Object.assign(globalThis, { TextEncoder, TextDecoder });

// Nor MessageChannel, which antd's forms use to run a task later. Node's own
// keeps the process alive (its ports are never closed): this one posts the
// messages with setTimeout instead.
if (typeof globalThis.MessageChannel === "undefined") {
  class TimeoutMessagePort {
    onmessage = null;
    other = null;
    postMessage(data) {
      setTimeout(() => this.other?.onmessage?.({ data }), 0);
    }
    close() {}
    start() {}
  }
  class TimeoutMessageChannel {
    constructor() {
      this.port1 = new TimeoutMessagePort();
      this.port2 = new TimeoutMessagePort();
      this.port1.other = this.port2;
      this.port2.other = this.port1;
    }
  }
  globalThis.MessageChannel = TimeoutMessageChannel;
}
