import { useEffect, useRef, type PropsWithChildren } from "react";
import { createPortal } from "react-dom";
import cn from "../../utils/cn";

type ModalProps = PropsWithChildren<{
  open: boolean;
  onClose: () => void;
  className?: string;
  // ids of the title / description, so screen readers announce them
  labelledBy?: string;
  describedBy?: string;
}>;

// Built on the native <dialog>. showModal() puts it in the top layer (above
// everything, no z-index needed), makes the page behind inert so
// Tab can't leave it, and close() puts focus back where it was.
// Still portalled to <body> so it doesn't inherit text styles from wherever
// it's rendered, or end up nested inside a parent <form>.
// Give a child data-autofocus to focus it on open instead of the first control.
const Modal = ({
  open,
  onClose,
  children,
  className,
  labelledBy,
  describedBy,
}: ModalProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  // read by the native close event, which can't see the latest props
  const openRef = useRef(open);
  openRef.current = open;

  // The open prop stays in charge; the dialog just follows it
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      // Escape: ask the parent to close rather than closing ourselves
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // The browser can still close it without us (e.g. Escape pressed
      // repeatedly), so keep the parent's state in step
      onClose={() => {
        if (openRef.current) onClose();
      }}
      // The dialog fills the screen and the card sits inside it, so a press
      // that lands on the dialog itself is on the backdrop around the card
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cn(
        "fixed inset-0 m-0 size-full max-w-none max-h-none p-4 bg-transparent text-inherit open:flex items-center justify-center",
        "backdrop:bg-black/40 backdrop:backdrop-blur-sm backdrop:transition-opacity backdrop:duration-200 backdrop:starting:opacity-0",
      )}
    >
      {/* unmounted while closed, so forms inside start fresh each time */}
      {open && (
        <div
          className={cn(
            // text colour set here: portalled to <body>, it's outside the
            // root layout that sets the app's text colour
            "w-full max-w-sm flex flex-col gap-4 p-6 rounded-xl border border-gray-200 bg-white text-gray-900 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 dark:text-white",
            // fade and scale in on open; nothing to undo on close
            "transition-[opacity,scale] duration-200 ease-out starting:opacity-0 starting:scale-95 motion-reduce:transition-none",
            className,
          )}
        >
          {children}
        </div>
      )}
    </dialog>,
    document.body,
  );
};

export default Modal;
