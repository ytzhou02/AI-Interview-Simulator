import { useEffect, type ReactNode } from 'react';
import { CloseIcon } from './Icons';

interface ModalProps {
  open: boolean;
  title: string;
  titleId: string;
  closeLabel: string;
  variant?: 'default' | 'confirm';
  onClose: () => void;
  actions: ReactNode;
  children: ReactNode;
}

export function Modal({
  open,
  title,
  titleId,
  closeLabel,
  variant = 'default',
  onClose,
  actions,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        className={`modal-panel animate-in${variant === 'confirm' ? ' is-confirm' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
          {variant !== 'confirm' && (
            <button
              type="button"
              className="modal-close"
              aria-label={closeLabel}
              onClick={onClose}
            >
              <CloseIcon size={18} strokeWidth={1.7} />
            </button>
          )}
        </div>

        <div className="modal-body">{children}</div>
        <div className="modal-actions">{actions}</div>
      </div>
    </div>
  );
}
