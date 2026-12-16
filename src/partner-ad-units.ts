export type AdUnit = {
  approved: boolean;
  key: string;
  src: string;
  container: string;
  width: number;
  height: number;
  format: 'native' | 'jsasync';
  // Copy JSAsync options exactly from Adsterra's approved Get Code snippet.
  options?: { key: string; format: 'js'; async: true; container: string; params: Record<string, unknown> };
};
export type Slot = 'desktop' | 'mobile' | 'left' | 'right';
// Approval is per unit AND format. Never convert the old iFRAME Sync keys to JSAsync.
// Supplied side iFRAME Sync codes are preserved in config/adsterra-disabled-sync.json.
// They intentionally remain outside this executable manifest until a supported code is supplied.
// Existing Native Banner, placement 32881475; approved for mirror-trap.onrender.com.
// User confirmed this same responsive native unit for both desktop and mobile.
// Native is JSAsync by default; preserve its original code URL and container ID.
const bottom: AdUnit = {
  approved: true,
  key: '8b03886b77a70873eac3eb6e929ee07d',
  src: 'https://bauval.org/21/8b03886b77a70873eac3eb6e929ee07d',
  container: 'container-8b03886b77a70873eac3eb6e929ee07d',
  width: 728,
  height: 250,
  format: 'native',
};
export const adUnits: Record<Slot, AdUnit | null> = {
  desktop: bottom,
  mobile: bottom,
   left: {
    approved: true,
    key: 'a9bc3214a0a41435c491d019afaf2367',
    src: 'https://bauval.org/22/a9bc3214a0a41435c491d019afaf2367',
    container: 'atContainer-a9bc3214a0a41435c491d019afaf2367',
    width: 160,
    height: 600,
    format: 'jsasync',
    options: {
      key: 'a9bc3214a0a41435c491d019afaf2367',
      format: 'js',
      async: true,
      container: 'atContainer-a9bc3214a0a41435c491d019afaf2367',
      params: {},
    },
  },
   right: {
    approved: true,
    key: '4296103d148484b8e79ee6fc6e52f20e',
    src: 'https://bauval.org/22/4296103d148484b8e79ee6fc6e52f20e',
    container: 'atContainer-4296103d148484b8e79ee6fc6e52f20e',
    width: 160,
    height: 300,
    format: 'jsasync',
    options: {
      key: '4296103d148484b8e79ee6fc6e52f20e',
      format: 'js',
      async: true,
      container: 'atContainer-4296103d148484b8e79ee6fc6e52f20e',
      params: {},
    },
  },
};

export function canLoadAd(unit: AdUnit | null): unit is AdUnit {
  if (!unit?.approved || !/^[a-f0-9]{32}$/.test(unit.key)) return false;
  let url: URL;
  try { url = new URL(unit.src); } catch { return false; }
  if (url.protocol !== 'https:' || url.username || url.password || !url.pathname.includes(unit.key)) return false;
  if (!unit.container || unit.width <= 0 || unit.height <= 0) return false;
  if (unit.format === 'native') return unit.container === `container-${unit.key}`;
  const options = unit.options;
  return unit.format === 'jsasync' && options?.key === unit.key && options.format === 'js'
    && options.async === true && options.container === unit.container;
}
