import { useState, useRef, useLayoutEffect, useCallback } from "react";

/**
 * Tracks the horizontal bounds (left, width) of the active element inside a scrollable
 * tab/segmented bar so an indicator underline or pill can glide smoothly with CSS transforms.
 */
export function useSlidingIndicator(activeKey, options = {}) {
  const { enabled = true, scrollOnActive = true, deps = [] } = options;
  const containerRef = useRef(null);
  const itemRefs = useRef({});
  const hasMountedRef = useRef(false);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0, ready: false });

  const setItemRef = useCallback(
    (key) => (el) => {
      if (el) itemRefs.current[key] = el;
      else delete itemRefs.current[key];
    },
    []
  );

  useLayoutEffect(() => {
    if (!enabled) return;

    const updateIndicator = () => {
      const activeEl = itemRefs.current[activeKey];
      if (!activeEl) return;
      setIndicatorStyle({
        left: activeEl.offsetLeft,
        width: activeEl.offsetWidth,
        ready: true,
      });
    };

    updateIndicator();

    if (scrollOnActive && hasMountedRef.current) {
      const activeEl = itemRefs.current[activeKey];
      activeEl?.scrollIntoView?.({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }
    hasMountedRef.current = true;

    const container = containerRef.current;
    const ro =
      typeof ResizeObserver !== "undefined" && container
        ? new ResizeObserver(updateIndicator)
        : null;
    if (ro && container) ro.observe(container);
    window.addEventListener("resize", updateIndicator);

    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, enabled, scrollOnActive, ...deps]);

  return { containerRef, setItemRef, indicatorStyle };
}

/**
 * Coordinates horizontal directional tab transitions (`animate-tab-next` / `animate-tab-prev`)
 * based on whether the newly selected tab comes after or before the previous tab in `order`.
 */
export function useDirectionalTabs(order, initialTab) {
  const [activeTab, setActiveTabState] = useState(initialTab);
  const [tabAnimClass, setTabAnimClass] = useState("animate-fade-in");

  const setActiveTab = useCallback(
    (nextTab) => {
      if (nextTab === activeTab) return;
      const prevIndex = order.indexOf(activeTab);
      const nextIndex = order.indexOf(nextTab);
      setTabAnimClass(nextIndex >= prevIndex ? "animate-tab-next" : "animate-tab-prev");
      setActiveTabState(nextTab);
    },
    [activeTab, order]
  );

  return { activeTab, setActiveTab, tabAnimClass };
}
