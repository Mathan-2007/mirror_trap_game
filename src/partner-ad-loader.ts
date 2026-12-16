import { canLoadAd, type AdUnit } from './partner-ad-units.ts';

type AdWindow = Window & { atAsyncOptions?: NonNullable<AdUnit['options']>[] };
const requested = new WeakMap<Document, Set<string>>();

// Detect renderable DOM, not ad impressions. Never read a frame's document:
// provider-owned cross-origin frames must remain opaque to the application.
export function hasAdContent(container: HTMLElement, failed = new WeakSet<Element>()): boolean {
  const win = container.ownerDocument.defaultView;
  if (!win) return false;
  function visit(element: Element): boolean {
    if (['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE'].includes(element.tagName)) return false;
    const style = win!.getComputedStyle(element);
    if (element.hasAttribute('hidden') || style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0') return false;
    const rect = element.getBoundingClientRect();
    const width = rect.width || parseFloat(style.width) || parseFloat(element.getAttribute('width') || '');
    const height = rect.height || parseFloat(style.height) || parseFloat(element.getAttribute('height') || '');
    const pixel = (Number.isFinite(width) && width <= 1) || (Number.isFinite(height) && height <= 1);
    if (!failed.has(element) && !pixel) {
      if (element.tagName === 'IMG') {
        const image = element as HTMLImageElement;
        if (image.complete && image.naturalWidth === 0) return false;
        // Let lazy images acquire their natural size before their load event.
        if (image.currentSrc || image.getAttribute('src') || image.getAttribute('srcset')) return true;
      }
      if (element.tagName === 'IFRAME') {
        const frame = element as HTMLIFrameElement;
        if (frame.hasAttribute('srcdoc') || (frame.getAttribute('src') && frame.getAttribute('src') !== 'about:blank')) return true;
      }
      if (style.backgroundImage && style.backgroundImage !== 'none') return true;
      if (['SVG', 'CANVAS', 'VIDEO', 'svg'].includes(element.tagName)) return true;
      if (Array.from(element.childNodes).some(node => node.nodeType === 3 && node.textContent?.trim())) return true;
    }
    return Array.from(element.children).some(visit);
  }
  return visit(container);
}

export function mountPartnerAd(host: HTMLElement, unit: AdUnit, onVisible: (visible: boolean) => void) {
  const doc = host.ownerDocument;
  const win = doc.defaultView as AdWindow | null;
  if (!win || !canLoadAd(unit)) return () => {};
  const keys = requested.get(doc) ?? new Set<string>();
  requested.set(doc, keys);
  let disposed = false;
  let observer: MutationObserver | undefined;
  let resize: ResizeObserver | undefined;
  let poll: number | undefined;
  let scheduled: number | undefined;
  let options: NonNullable<AdUnit['options']> | undefined;
  let script: HTMLScriptElement | undefined;
  let lastVisible: boolean | undefined;
  const failed = new WeakSet<Element>();
  const sized = new WeakSet<Element>();
  const container = doc.createElement('div');
  container.id = unit.container;
  const inspect = () => {
    scheduled = undefined;
    if (disposed) return;
    // Observe nested sizing too: providers may retain a fixed outer wrapper.
    if (resize) for (const node of [container, ...Array.from(container.querySelectorAll('*'))]) {
      if (!sized.has(node)) { sized.add(node); resize.observe(node); }
    }
    const visible = hasAdContent(container, failed);
    if (visible !== lastVisible) { lastVisible = visible; onVisible(visible); }
  };
  const schedule = () => {
    if (!disposed && scheduled === undefined) scheduled = win.setTimeout(inspect, 0);
  };
  const mediaEvent = (event: Event) => {
    const target = event.target as Element;
    if (event.type === 'error') failed.add(target);
    else failed.delete(target);
    schedule();
  };
  // Defer the first request so StrictMode's disposable effect does not load an ad.
  const start = win.setTimeout(() => {
    if (disposed || keys.has(unit.key) || doc.getElementById(unit.container)) return;
    keys.add(unit.key);
    host.append(container);
    observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'attributes' && ['src', 'srcset'].includes(record.attributeName || '')) failed.delete(record.target as Element);
      }
      schedule();
    });
    observer.observe(container, { childList: true, subtree: true, attributes: true, characterData: true });
    container.addEventListener('load', mediaEvent, true);
    container.addEventListener('error', mediaEvent, true);
    win.addEventListener('resize', schedule);
    // Stylesheet loads/classes/background changes need not insert new DOM.
    doc.addEventListener('load', schedule, true);
    if (typeof ResizeObserver !== 'undefined') resize = new ResizeObserver(schedule);
    poll = win.setInterval(schedule, 1000);
    inspect();
    if (unit.format === 'jsasync') {
      options = { ...unit.options! };
      win.atAsyncOptions = win.atAsyncOptions || [];
      win.atAsyncOptions.push(options);
    }
    script = doc.createElement('script');
    script.async = true;
    script.dataset.cfasync = 'false';
    script.src = unit.src;
    script.onload = schedule;
    script.onerror = schedule;
    if (unit.format === 'jsasync') {
      script.type = 'text/javascript';
      script.fetchPriority = 'high';
      doc.head.append(script);
    } else {
      host.append(script);
    }
    // Empty slots collapse, but observation continues for late provider content.
    // Only consent withdrawal/unmount disposes the loader; no timeout reinvokes it.
  }, 0);
  return () => {
    disposed = true;
    win.clearTimeout(start);
    if (scheduled !== undefined) win.clearTimeout(scheduled);
    if (poll !== undefined) win.clearInterval(poll);
    observer?.disconnect();
    resize?.disconnect();
    container.removeEventListener('load', mediaEvent, true);
    container.removeEventListener('error', mediaEvent, true);
    win.removeEventListener('resize', schedule);
    doc.removeEventListener('load', schedule, true);
    if (options && win.atAsyncOptions) win.atAsyncOptions = win.atAsyncOptions.filter(value => value !== options);
    script?.remove();
    container.remove();
  };
}
