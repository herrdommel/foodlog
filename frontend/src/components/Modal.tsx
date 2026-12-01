import { type ReactNode } from 'react';

export function Modal({
  label,
  onClose,
  dismissible = true,
  className = '',
  children,
}: {
  label: string;
  onClose: () => void;
  dismissible?: boolean;
  className?: string;
  children: (close: () => void) => ReactNode;
}) {
  return (
    <dialog
      ref={(element) => {
        if (element && !element.open) element.showModal();
      }}
      aria-label={label}
      onCancel={(event) => {
        if (!dismissible) event.preventDefault();
      }}
      onClose={(event) => {
        if (dismissible) onClose();
        else event.currentTarget.showModal();
      }}
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={`m-auto max-h-[92vh] overflow-auto rounded-xl bg-raised text-fg backdrop:bg-black/70 ${className}`}
    >
      {children(onClose)}
    </dialog>
  );
}
