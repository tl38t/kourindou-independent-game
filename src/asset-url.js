export const assetUrl = (path) => globalThis.__KOURINDOU_ASSETS__?.[path]
  ?? `${import.meta.env.BASE_URL}assets/${path}`;
