import { canLoadAd, type AdUnit } from './partner-ad-units.ts';

type AdWindow = Window & { atAsyncOptions?: NonNullable<AdUnit['options']>[] };
// A provider has no general unload API. Do not reinvoke a unit after resize or React remount.
const requested = new WeakMap<Document, Set<string>>();
export function mountPartnerAd(host: HTMLElement, unit: AdUnit, onVisible: (visible: boolean) => void) {
  const doc = host.ownerDocument;
  const win = doc.defaultView as AdWindow | null;
  if (!win || !canLoadAd(unit)) return () => {};
  const keys = requested.get(doc) ?? new Set<string>();
  requested.set(doc, keys);
  let disposed = false;
  let observer: MutationObserver | undefined;
  let timeout: number | undefined;
  let options: NonNullable<AdUnit['options']> | undefined;
  let script: HTMLScriptElement | undefined;
  const listeners: Array<() => void> = [];
  const watched = new WeakSet<Element>();
  const container = doc.createElement('div');
  container.id = unit.container;
  // Deferring avoids React StrictMode's disposable first effect issuing an ad request.
  const start = win.setTimeout(() => {
    if (disposed || keys.has(unit.key) || doc.getElementById(unit.container)) return;
    keys.add(unit.key);
    host.append(container);
    const show = () => {
      if (disposed) return;
      onVisible(true);
      if (timeout !== undefined) win.clearTimeout(timeout);
    };
    const inspect = () => {
      for (const image of Array.from(container.querySelectorAll('img'))) {
        if (image.complete && image.naturalWidth > 0) show();
        if (!watched.has(image)) {
          watched.add(image);
          image.addEventListener('load', show);
          listeners.push(() => image.removeEventListener('load', show));
        }
      }
      for (const frame of Array.from(container.querySelectorAll('iframe'))) {
        if (watched.has(frame)) continue;
        watched.add(frame);
        // Provider-created frame load is only a layout signal, never proof of an impression.
        const loaded = () => {
          if (frame.src && frame.src !== 'about:blank' && Number(frame.height) !== 0) show();
        };
        frame.addEventListener('load', loaded);
        listeners.push(() => frame.removeEventListener('load', loaded));
      }
    };
    observer = new MutationObserver(inspect);
    observer.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    timeout = win.setTimeout(() => {
      disposed = true;
      observer?.disconnect();
      container.remove();
      script?.remove();
      onVisible(false);
    }, 15000);
    if (unit.format === 'jsasync') {
      options = { ...unit.options! };
      win.atAsyncOptions = win.atAsyncOptions || [];
      win.atAsyncOptions.push(options);
    }
    script = doc.createElement('script');
    script.async = true;
    script.dataset.cfasync = 'false';
    script.src = unit.src;
    script.onerror = () => {
      if (disposed) return;
      disposed = true;
      observer?.disconnect();
      container.remove();
      onVisible(false);
      if (timeout !== undefined) win.clearTimeout(timeout);
    };
    // No custom frame, document.write override, or iframe-to-JS format conversion.
    host.append(script);
  }, 0);
  return () => {
    disposed = true;
    win.clearTimeout(start);
    if (timeout !== undefined) win.clearTimeout(timeout);
    observer?.disconnect();
    for (const remove of listeners) remove();
    if (options && win.atAsyncOptions) win.atAsyncOptions = win.atAsyncOptions.filter(value => value !== options);
    script?.remove();
    container.remove();
  };
}
