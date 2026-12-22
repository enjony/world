// Keep network and visibility changes local to a single streaming test.
export function warmBrowser() {
  const page = Object.assign(new EventTarget(), { hidden: false, querySelector: () => null });
  const network = Object.assign(new EventTarget(), { saveData: false, effectiveType: "4g" });
  const properties = [
    [globalThis, "document", page],
    [globalThis, "window", new EventTarget()],
    [navigator, "connection", network],
  ] as const;
  const restore = properties.map(([target, key, value]) => {
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    Object.defineProperty(target, key, { configurable: true, value });
    return () => {
      if (descriptor) Object.defineProperty(target, key, descriptor);
      else Reflect.deleteProperty(target, key);
    };
  });
  return {
    page,
    saveData(value: boolean) {
      network.saveData = value;
      network.dispatchEvent(new Event("change"));
    },
    restore() {
      for (const reset of restore) reset();
    },
  };
}
