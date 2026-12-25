import { Dialog as Radix } from 'radix-ui';
import { X } from 'lucide-react';
import { Icon } from './Icon.jsx';

/** Modal with focus trap and Escape to close. `side` opens it as a drawer from the right. */
export function Dialog({ open, onClose, title, description, side, children }) {
  return (
    <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-[1100] bg-navy-900/50" />
        <Radix.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={`fixed z-[1110] overflow-y-auto bg-white p-5 shadow-float ${
            side
              ? 'inset-y-0 right-0 w-full max-w-md'
              : 'inset-x-4 top-1/2 mx-auto max-h-[90dvh] max-w-md -translate-y-1/2 rounded-panel'
          }`}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <Radix.Title className="text-h2">{title}</Radix.Title>
            <Radix.Close className="-m-2 flex size-11 items-center justify-center rounded-button hover:bg-sand-50">
              <Icon as={X} label="Close" />
            </Radix.Close>
          </div>
          {description && (
            <Radix.Description className="mb-4 text-slate-700">{description}</Radix.Description>
          )}
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
