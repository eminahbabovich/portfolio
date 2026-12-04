import { Command } from "cmdk";
import { useEffect, useRef, useState } from "react";
import type { PaletteData, PaletteRun } from "../../lib/palette";
import { paletteScore } from "../../lib/palette-search";
import {
  OPEN_PALETTE_EVENT,
  OPEN_TERMINAL_EVENT,
  openChat,
  openMatch,
  runRace,
} from "../../lib/events";
import { setThemePreference } from "../../lib/theme";
import { showToast } from "../ui/toast";

function download(href: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = "";
  link.click();
}

async function run(action: PaletteRun, data: PaletteData) {
  switch (action.type) {
    case "navigate":
      window.location.assign(action.href);
      return;
    case "download":
      download(action.href);
      return;
    case "external":
      window.open(action.href, "_blank", "noopener,noreferrer");
      return;
    case "copy-email":
      try {
        await navigator.clipboard.writeText(action.email);
        showToast(data.toasts.emailCopied);
      } catch {
        showToast(`${data.toasts.copyBlocked} ${action.email}`, 6000);
      }
      return;
    case "theme":
      setThemePreference(action.preference);
      showToast(data.toasts.theme[action.preference]);
      return;
    case "terminal":
      document.dispatchEvent(new Event(OPEN_TERMINAL_EVENT));
      return;
    case "chat":
      openChat();
      return;
    case "race":
      runRace(action.href);
      return;
    case "match":
      // After the palette has given focus back (changeOpen), so the textarea keeps it.
      setTimeout(() => openMatch(action.href), 0);
      return;
  }
}

interface Props {
  data: PaletteData;
}

export function CommandPalette({ data }: Props) {
  // Mounted on the first open, so it starts open.
  const [open, setOpen] = useState(true);
  // Radix only refocuses its own Dialog.Trigger; this palette opens from outside, so it
  // remembers what had focus (the header button, or the page for Ctrl+K) and returns there.
  const returnFocus = useRef<Element | null>(document.activeElement);

  useEffect(() => {
    const show = () => {
      returnFocus.current = document.activeElement;
      setOpen(true);
    };
    document.addEventListener(OPEN_PALETTE_EVENT, show);
    return () => document.removeEventListener(OPEN_PALETTE_EVENT, show);
  }, []);

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) return;
    const target = returnFocus.current;
    // After Radix has finished closing, or it would take focus away again.
    setTimeout(() => {
      if (target instanceof HTMLElement && target.isConnected) target.focus();
    }, 0);
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={changeOpen}
      label={data.label}
      // Items pass their label as the first keyword (see below).
      filter={(_value, search, keywords = []) =>
        paletteScore(search, keywords[0] ?? "", keywords.slice(1))
      }
      overlayClassName="fixed inset-0 z-40 bg-bg/80"
      contentClassName="fixed top-[10vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-[36rem] -translate-x-1/2 overflow-hidden rounded-frame border border-line-strong bg-surface text-text"
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <span aria-hidden="true" className="font-mono text-15 text-muted">
          &gt;
        </span>
        <Command.Input
          placeholder={data.placeholder}
          className="min-h-13 w-full bg-transparent text-17 placeholder:text-muted focus:outline-none"
        />
      </div>
      <Command.List className="max-h-[min(60vh,26rem)] overflow-y-auto overscroll-contain p-2">
        <Command.Empty className="px-3 py-6 text-15 text-muted">
          {data.empty}
        </Command.Empty>
        {data.groups
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <Command.Group
              key={group.id}
              heading={group.heading}
              className="mb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-13 [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted"
            >
              {group.items.map((item) => (
                <Command.Item
                  key={item.id}
                  value={item.id}
                  keywords={[item.label, ...item.keywords]}
                  onSelect={() => {
                    changeOpen(false);
                    void run(item.run, data);
                  }}
                  className="cursor-pointer rounded-button border-l-2 border-transparent px-3 py-2 text-15 text-body data-[selected=true]:border-text data-[selected=true]:bg-bg data-[selected=true]:text-text"
                >
                  {item.label}
                </Command.Item>
              ))}
            </Command.Group>
          ))}
      </Command.List>
      <p
        aria-hidden="true"
        className="flex gap-4 border-t border-line px-4 py-2 font-mono text-12 text-muted"
      >
        <span>↑↓ {data.keys.move}</span>
        <span>enter {data.keys.open}</span>
        <span>esc {data.keys.close}</span>
      </p>
    </Command.Dialog>
  );
}
