/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** CI build number (GitHub run number); unset in local builds. */
  readonly VITE_BUILD?: string;
}
