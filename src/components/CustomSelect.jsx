import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check } from "lucide-react";

/**
 * Custom accessible dropdown select rendered through a React Portal so menus
 * never get clipped inside modals, scrollable tables, or overflow cards.
 */
export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select option",
  icon: LeadingIcon = null,
  align = "left",
  size = "md",
  disabled = false,
  className = "",
  buttonClassName = "",
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const optionRefs = useRef([]);

  const selectedIndex = options.findIndex((opt) => String(opt.value) === String(value));
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;
    const maxWidth = Math.min(320, window.innerWidth - 16);
    const minWidth = Math.min(Math.max(rect.width, 140), maxWidth);

    let left = align === "right" ? rect.right - minWidth : rect.left;
    if (left + minWidth > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - minWidth - 8);
    }
    if (left < 8) left = 8;

    setCoords({
      openUp,
      minWidth,
      maxWidth,
      left,
      right: align === "right" ? Math.max(8, window.innerWidth - rect.right) : undefined,
      top: openUp ? undefined : Math.min(window.innerHeight - 16, rect.bottom + 8),
      bottom: openUp ? Math.max(8, window.innerHeight - rect.top + 8) : undefined,
    });
  }, [align]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);

    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target) &&
        (!menuRef.current || !menuRef.current.contains(event.target))
      ) {
        setOpen(false);
      }
    };

    const handleViewportChange = () => updatePosition();

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, selectedIndex, updatePosition]);

  useEffect(() => {
    if (open && highlightedIndex >= 0 && optionRefs.current[highlightedIndex]) {
      optionRefs.current[highlightedIndex].scrollIntoView({ block: "nearest" });
    }
  }, [open, highlightedIndex]);

  const handleSelect = (option) => {
    if (!option || option.disabled) return;
    onChange?.(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % Math.max(options.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + options.length) % Math.max(options.length, 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setHighlightedIndex(Math.max(options.length - 1, 0));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (options[highlightedIndex]) {
        handleSelect(options[highlightedIndex]);
      }
    }
  };

  const menuNode =
    open && coords && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              zIndex: 9999,
              top: coords.top,
              bottom: coords.bottom,
              left: coords.right === undefined ? coords.left : undefined,
              right: coords.right,
              minWidth: coords.minWidth,
              maxWidth: coords.maxWidth,
            }}
            className={`overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5 animate-modal-in dark:border-slate-700/80 dark:bg-slate-900 dark:shadow-black/50 dark:ring-white/10 ${
              coords.openUp ? "origin-bottom" : "origin-top"
            }`}
          >
            <div className="max-h-64 overflow-y-auto space-y-0.5">
              {options.length === 0 ? (
                <div className="px-3 py-2 text-xs text-slate-400">No options available</div>
              ) : (
                options.map((opt, idx) => {
                  const isSelected = String(opt.value) === String(value);
                  const isHighlighted = idx === highlightedIndex;
                  const OptIcon = opt.icon || null;

                  return (
                    <button
                      key={`${String(opt.value)}-${idx}`}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(opt)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-100 ${
                        opt.disabled
                          ? "cursor-not-allowed opacity-50"
                          : isSelected
                          ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                          : isHighlighted
                          ? "bg-slate-100/90 text-slate-900 dark:bg-slate-800 dark:text-white"
                          : "text-slate-700 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {OptIcon && (
                          <OptIcon
                            className={`h-4 w-4 shrink-0 ${
                              isSelected
                                ? "text-brand-600 dark:text-brand-400"
                                : "text-slate-400 dark:text-slate-500"
                            }`}
                          />
                        )}
                        {opt.dotClass && (
                          <span className={`h-2 w-2 shrink-0 rounded-full ${opt.dotClass}`} />
                        )}
                        <span className="truncate">{opt.label}</span>
                      </span>

                      <span className="flex shrink-0 items-center gap-2">
                        {typeof opt.count === "number" && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                              isSelected
                                ? "bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            {opt.count}
                          </span>
                        )}
                        {isSelected && (
                          <Check className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || placeholder}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`group flex w-full items-center justify-between gap-2 rounded-xl border bg-white text-left font-medium transition-all duration-150 select-none focus:outline-none dark:bg-slate-800 ${
          size === "sm"
            ? "px-3 py-2 text-xs sm:text-sm"
            : size === "xs"
            ? "px-2.5 py-1.5 text-xs"
            : "px-3.5 py-2.5 text-sm"
        } ${
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400 opacity-75 dark:border-slate-700 dark:text-slate-500"
            : open
            ? "border-brand-500 text-slate-900 ring-2 ring-brand-100 shadow-sm dark:border-brand-400 dark:text-white dark:ring-brand-900/50"
            : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50/70 focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800/80 dark:focus:border-brand-400 dark:focus:ring-brand-900/50"
        } ${buttonClassName}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {LeadingIcon && (
            <LeadingIcon
              className={`h-4 w-4 shrink-0 transition-colors ${
                open
                  ? "text-brand-600 dark:text-brand-400"
                  : "text-slate-400 group-hover:text-slate-500 dark:text-slate-400"
              }`}
            />
          )}
          {selectedOption?.dotClass && (
            <span className={`h-2 w-2 shrink-0 rounded-full ${selectedOption.dotClass}`} />
          )}
          <span className="truncate font-medium">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 dark:text-slate-400 ${
            open ? "rotate-180 text-brand-600 dark:text-brand-400" : ""
          }`}
        />
      </button>

      {menuNode}
    </div>
  );
}
