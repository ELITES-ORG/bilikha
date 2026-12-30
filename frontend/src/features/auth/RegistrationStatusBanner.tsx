import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock3, CircleAlert, FilePenLine, IdCard } from 'lucide-react';
import { useCurrentUser } from './api';
import { accountNotice } from '@/features/verification/notices';
import { idStepPathFor, readVerifiedSeen } from '@/features/verification/status';
import { Badge, Container } from '@/components/ui';

/** Where a creative acts on a rejection, so where its reason is always shown. */
const PROFILE_EDITOR_PATH = '/account/profile';

/**
 * Where an account's creative profile stands. Silent whenever the pinned
 * verification banner has something more urgent to say: `accountNotice` picks
 * one notice for both.
 */
export function RegistrationStatusBanner() {
  const { data: user } = useCurrentUser();
  const { pathname } = useLocation();
  const notice = accountNotice(user, readVerifiedSeen());

  if (notice === 'profile_needs_id') {
    return (
      <Banner
        tone="warning"
        icon={<IdCard className="size-4" aria-hidden="true" />}
        label="Not public yet"
        message="Your creative page is ready. Add a photo of your ID to publish it."
        action={
          <Link to={idStepPathFor(pathname)} className="u-tap link-underline font-medium">
            Add your ID
          </Link>
        }
      />
    );
  }

  if (notice === 'profile_review') {
    return (
      <Banner
        tone="warning"
        icon={<Clock3 className="size-4" aria-hidden="true" />}
        label="Under review"
        message="Your creative profile is being reviewed."
      />
    );
  }

  if (notice === 'profile_declined' && user?.rejectionReason) {
    return (
      <Banner
        tone="danger"
        icon={<CircleAlert className="size-4" aria-hidden="true" />}
        label="Not approved"
        message={
          <>
            Your creative profile was not approved.{' '}
            {/* A long reason would fill a phone's screen on every page. */}
            <span className={pathname === PROFILE_EDITOR_PATH ? undefined : 'max-sm:hidden'}>
              {user.rejectionReason}
            </span>
          </>
        }
        action={
          // Straight to the editor, not the hub: the label promises editing,
          // and /account stopped carrying a form when it became a hub.
          <Link to={PROFILE_EDITOR_PATH} className="u-tap link-underline font-medium">
            Edit and resubmit
          </Link>
        }
      />
    );
  }

  if (notice === 'profile_draft') {
    return (
      <Banner
        tone="neutral"
        icon={<FilePenLine className="size-4" aria-hidden="true" />}
        label="Incomplete"
        message="Your creative profile is not finished, so it is not in the directory yet."
      />
    );
  }

  if (notice === 'profile_declined') {
    return (
      <Banner
        tone="danger"
        icon={<CircleAlert className="size-4" aria-hidden="true" />}
        label="Suspended"
        message="Your creative profile was not approved, so it is not in the directory."
        action={
          // Straight to the editor, not the hub: the label promises editing,
          // and /account stopped carrying a form when it became a hub.
          <Link to={PROFILE_EDITOR_PATH} className="u-tap link-underline font-medium">
            Edit and resubmit
          </Link>
        }
      />
    );
  }

  return null;
}

function Banner({
  tone,
  icon,
  label,
  message,
  action,
}: {
  tone: 'warning' | 'danger' | 'neutral';
  icon: ReactNode;
  label: string;
  message: ReactNode;
  action?: ReactNode;
}) {
  const surfaces = {
    warning: 'border-warning-100 bg-warning-50 text-warning-700',
    danger: 'border-danger-100 bg-danger-50 text-danger-700',
    neutral: 'border-hairline bg-slate-50 text-ink-muted',
  } as const;

  return (
    <div className={`border-b ${surfaces[tone]}`}>
      {/* One line on a phone: the icon stands in for the badge there. */}
      <Container width="wide" className="flex items-center gap-2 py-2 sm:gap-3">
        <span className="shrink-0 sm:hidden">{icon}</span>
        <Badge tone={tone} icon={icon} className="max-sm:hidden">
          {label}
        </Badge>
        <p className="min-w-0 flex-1 text-xs text-pretty sm:text-sm">
          {message} {action}
        </p>
      </Container>
    </div>
  );
}
