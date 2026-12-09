/// <reference types="vite/client" />

import type { YotApi } from '../shared/ipc';

declare global {
  interface Window {
    yot: YotApi;
  }
}

export {};
