import type { AdminProfileIdStatus } from '@contracts/admin';

/**
 * Why a page cannot be published yet: its owner's ID is not verified (ADR
 * 0065). `label` marks the row in the queue, `note` explains it on the page.
 */
export const ID_NEEDED_BEFORE_PUBLISHING: Record<
  Exclude<AdminProfileIdStatus, 'verified'>,
  { label: string; note: string }
> = {
  none: {
    label: 'No ID yet',
    note: 'They have not sent an ID yet, so this page cannot be published. They are being asked for one.',
  },
  waiting: {
    label: 'ID to check',
    note: 'Check their ID first. This page can be published once it is verified.',
  },
  declined: {
    label: 'ID not accepted',
    note: 'Their ID was not accepted, so this page cannot be published.',
  },
};
