"use client";;
import {
  createContext,
  createElement,
  Fragment,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  version,
} from "react";

const PreviewFrameContext = createContext(false);

const PreviewPortalNodeContext = createContext(null);

export const PreviewFrameProvider = (props) => (
  <PreviewFrameContext.Provider value={true}>
    <PreviewPortalNodeContext.Provider value={props.container ?? null}>
      {props.children}
    </PreviewPortalNodeContext.Provider>
  </PreviewFrameContext.Provider>
);

export const usePreviewFrame = () => useContext(PreviewFrameContext);

export const usePreviewPortal = () => useContext(PreviewPortalNodeContext);

const [major = 0, minor = 0] = version.split(".").map(Number);
/** `<Fragment ref>`, which finds where a popup is written without a wrapper element. */
const fragmentRefs = major > 19 || (major === 19 && minor >= 3);

const PROBE = "popup-source-probe";

/** The element a fragment sits in: the target of an event dispatched on it. */
const parentOf = fragment => {
  const root = fragment?.getRootNode();
  if (!(root instanceof Document || root instanceof ShadowRoot)) {
    return null;
  }
  let parent = null;
  const catchProbe = (event) => {
    event.stopPropagation();
    parent = event.target instanceof Element ? event.target : null;
  };
  root.addEventListener(PROBE, catchProbe, { capture: true });
  fragment?.dispatchEvent(new Event(PROBE, { bubbles: true }));
  root.removeEventListener(PROBE, catchProbe, { capture: true });
  return parent;
};

/** The direction and language an element reads in, as a key. */
const localeOf = (el) => {
  const lang = el.closest("[lang]")?.getAttribute("lang");
  return {
    dir: getComputedStyle(el).direction === "rtl" ? "rtl" : "ltr",
    lang: lang ?? null,
  };
};

/**
 * One `display: contents` element per direction and language in a container,
 * shared by the popups written in them, kept while one of them is mounted.
 */
const holders = new WeakMap();

const holdLocale = (base, dir, lang) => {
  const key = `${dir}|${lang ?? ""}`;
  let byKey = holders.get(base);
  if (!byKey) {
    byKey = new Map();
    holders.set(base, byKey);
  }
  let entry = byKey.get(key);
  if (!entry) {
    const el = base.ownerDocument.createElement("div");
    el.setAttribute("data-slot", "popup-locale");
    el.setAttribute("dir", dir);
    if (lang !== null) {
      el.setAttribute("lang", lang);
    }
    el.style.display = "contents";
    base.append(el);
    entry = { count: 0, el };
    byKey.set(key, entry);
  }
  const held = entry;
  held.count += 1;
  return {
    el: held.el,
    release: () => {
      held.count -= 1;
      if (held.count === 0) {
        held.el.remove();
        byKey.delete(key);
      }
    },
  };
};

/** Runs `sync` whenever a `dir` or `lang` attribute changes in the document. */
const watchers = new Set();
let observer;
const watchLocale = (sync) => {
  watchers.add(sync);
  if (!observer) {
    observer = new MutationObserver(() => {
      for (const run of watchers) {
        run();
      }
    });
    observer.observe(document.documentElement, {
      attributeFilter: ["dir", "lang"],
      subtree: true,
    });
  }
  return () => {
    watchers.delete(sync);
    if (watchers.size === 0) {
      observer?.disconnect();
      observer = undefined;
    }
  };
};

const subscribeNever = () => () => undefined;

/**
 * Where a popup portals by default: the docs preview's portal node inside a
 * preview, else `document.body` once hydrated; `undefined` (in place) on the
 * server, during hydration and while a preview's node mounts, so the HTML
 * matches. A `container` of the author's (`own`) wins, and `null` stays in
 * place.
 *
 * A portaled popup keeps the direction and language of where it's written:
 * render the root through `withSource`, and the popup goes into an element
 * carrying that `dir` and `lang` when they differ from the container's,
 * kept in sync as `dir` and `lang` attributes change. (React 19.3 and up,
 * which can ref a fragment; before, it takes the container's.)
 */
export const usePopupContainer = own => {
  const inPreview = usePreviewFrame();
  const previewNode = usePreviewPortal();
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const base = previewNode ?? (hydrated && !inPreview ? document.body : null);
  const tracked = own === undefined ? base : null;
  const fragment = useRef(null);
  const [holder, setHolder] = useState(null);
  // A holder left for another stays until the popup has moved out of it.
  const left = useRef([]);

  useLayoutEffect(() => {
    if (!(tracked && fragmentRefs)) {
      return;
    }
    let held;
    const sync = () => {
      const source = parentOf(fragment.current);
      const wanted = source && localeOf(source);
      const current = localeOf(tracked);
      const next =
        wanted && (wanted.dir !== current.dir || wanted.lang !== current.lang)
          ? holdLocale(tracked, wanted.dir, wanted.lang)
          : undefined;
      if (held && held.el === next?.el) {
        held.release();
      } else if (held) {
        left.current.push(held.release);
      }
      held = next;
      setHolder(next?.el ?? null);
    };
    sync();
    const stop = watchLocale(sync);
    return () => {
      stop();
      held?.release();
      for (const release of left.current.splice(0)) {
        release();
      }
      setHolder(null);
    };
  }, [tracked]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once the popup has rendered into the new holder.
  useLayoutEffect(() => {
    for (const release of left.current.splice(0)) {
      release();
    }
  }, [holder]);

  const setFragment = useCallback((instance) => {
    fragment.current = instance;
  }, []);
  const withSource = useCallback(
    (node) =>
      createElement(
        Fragment,
        fragmentRefs ? ({
          ref: setFragment
        }) : null,
        node
      ),
    [setFragment]
  );

  let container = own;
  if (own === undefined) {
    // A holder of another container (the preview's mounting) isn't used.
    container =
      (holder && holder.parentNode === tracked ? holder : base) ?? undefined;
  }
  return { container, withSource };
};
