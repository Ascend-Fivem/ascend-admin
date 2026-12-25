import { CircleAlert, CircleCheck } from 'lucide-react';
import { useAdmin } from '../state';

export function Toasts() {
  const { toasts, mode } = useAdmin();
  if (toasts.length === 0) return null;

  return (
    <div role="status" className={mode === 'mini' ? 'w-0 min-w-full px-2 pb-2' : 'pointer-events-none absolute bottom-4 right-4 z-20 flex w-80 flex-col gap-2'}>
      {(mode === 'mini' ? toasts.slice(-1) : toasts).map(({ id, bad, text }) => {
        const Icon = bad ? CircleAlert : CircleCheck;
        return (
          <p key={id} className="flex animate-enter items-center gap-2.5 rounded-lg border border-edge bg-raised px-3 py-2.5 shadow-xl">
            <Icon className={bad ? 'h-4 w-4 shrink-0 text-accent-ink' : 'h-4 w-4 shrink-0 text-good'} aria-hidden />
            {text}
          </p>
        );
      })}
    </div>
  );
}
