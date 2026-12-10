import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

// A dropdown you can type into to filter its options.
// options: [{ value, label, count? }]. Empty value ("") means nothing selected.
// count (optional) shows as a small grey badge on the right of the option.
const SearchableSelect = ({
  value = "",
  onChange,
  options = [],
  placeholder = "Search or select...",
  ariaLabel,
  className = "",
  inputClassName = "rounded-lg border-slate-300 py-2.5",
  menuClassName = "",
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  const selected = options.find((option) => option.value === value) || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => String(o.label).toLowerCase().includes(q)) : options;
  }, [options, query]);

  useEffect(() => {
    const onDocClick = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => setActive(0), [query, open]);

  const choose = (option) => {
    onChange?.(option.value);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Enter" && open && filtered[active]) {
      event.preventDefault();
      choose(filtered[active]);
    } else if (event.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <input
        ref={inputRef}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-autocomplete="list"
        value={open ? query : selected?.label || ""}
        placeholder={open && selected ? selected.label : placeholder}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        title={selected?.label || ""}
        className={`w-full truncate border bg-white pl-3 pr-14 text-sm font-normal text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 ${inputClassName}`}
      />

      <div className="absolute inset-y-0 right-2 flex items-center gap-1 text-slate-400">
        {selected && (
          <button
            type="button"
            aria-label="Clear selection"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onChange?.("");
              setQuery("");
            }}
            className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={14} />
          </button>
        )}
        <ChevronDown size={16} className="pointer-events-none" />
      </div>

      {open && (
        <ul
          role="listbox"
          className={`absolute right-0 z-40 mt-1.5 max-h-72 w-full min-w-[300px] overflow-auto rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-xl ${menuClassName}`}
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-slate-400">No matches</li>
          ) : (
            filtered.map((option, index) => (
              <li
                key={option.value}
                role="option"
                aria-selected={option.value === value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                onMouseEnter={() => setActive(index)}
                title={option.label}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 ${
                  index === active ? "bg-slate-100" : ""
                } ${option.value === value ? "font-medium text-blue-700" : "text-slate-700"}`}
              >
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.count !== undefined && option.count !== null && (
                  <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-slate-500">
                    {option.count}
                  </span>
                )}
                <Check
                  size={14}
                  className={`shrink-0 ${option.value === value ? "text-blue-600" : "invisible"}`}
                />
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};

export default SearchableSelect;
