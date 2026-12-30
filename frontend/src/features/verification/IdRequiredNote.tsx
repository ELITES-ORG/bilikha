import { useLocation } from 'react-router-dom';
import { IdCard } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui';
import { useI18n, type ResolvedMessage } from '@/i18n/i18n-context';
import { cn } from '@/lib/cn';
import { idStepPathFor } from './status';
import { useIdStanding } from './useIdStanding';

/** The actions that need a verified ID (ADR 0065). */
export type IdAction = 'send' | 'accept' | 'post';

/**
 * Said in place of an action that needs a verified ID, with the way to get one.
 * The ID page comes back here once the ID is sent. While it is being checked
 * there is nothing to press: an administrator has it.
 */
export function IdRequiredNote({
  action,
  onClose,
  className,
}: {
  action: IdAction;
  /** Adds "Not now", where the note took the place of a form. */
  onClose?: () => void;
  className?: string;
}) {
  const { message } = useI18n();
  const { standing } = useIdStanding();
  const { pathname, search } = useLocation();
  const text =
    standing === 'review'
      ? message('verification.required.review')
      : standing === 'declined'
        ? message('verification.required.declined')
        : message(`verification.required.${action}`);

  return (
    <div
      role="note"
      className={cn('rounded-sm border border-hairline bg-slate-50 px-4 py-3 text-sm text-ink', className)}
    >
      <p className="flex items-start gap-2 text-pretty">
        <IdCard className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <Copy message={text} />
      </p>
      {(standing !== 'review' || onClose) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {standing !== 'review' && (
            <ButtonLink to={idStepPathFor(`${pathname}${search}`)} size="sm">
              <Copy
                message={message(
                  standing === 'declined' ? 'verification.banner.retry.action' : 'verification.required.add',
                )}
              />
            </ButtonLink>
          )}
          {onClose && (
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              <Copy message={message('verification.required.later')} />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Copy({ message }: { message: ResolvedMessage }) {
  return <span lang={message.lang}>{message.text}</span>;
}
