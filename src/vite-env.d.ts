/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_NETWORK?: 'mainnet' | 'testnet';
  readonly VITE_DEFAULT_NODE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
