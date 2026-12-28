/**
 * In-app notification list rows. Titles and links are resolved at read time
 * so a deleted or suspended target tombstones rather than showing stale copy.
 */

export type NotificationType =
  | 'profile_approved'
  | 'profile_rejected'
  | 'profile_edit_acknowledged'
  | 'posting_replied'
  | 'agreement_issued'
  | 'agreement_revision_requested'
  | 'agreement_accepted'
  | 'agreement_event'
  | 'agreement_delivered'
  | 'agreement_completed'
  | 'agreement_cancelled'
  | 'rating_received'
  | 'organization_approved'
  | 'organization_rejected'
  | 'organization_invited'
  | 'organization_invitation_accepted'
  | 'id_verified'
  | 'offer_approved'
  | 'offer_rejected'
  | 'avatar_rejected'
  | 'logo_rejected'
  // A new cover was not approved (ADR 0061).
  | 'cover_rejected'
  // A photo, audio or video in a conversation expires in three days (ADR 0060).
  | 'attachment_expiring';

/**
 * Who a notification speaks for. An administrator's decision is Bilikha's: the
 * administrator is recorded, and never named to the person it is about.
 */
export type NotificationSender = 'bilikha' | 'person';

export interface NotificationActor {
  name: string;
  avatarUrl: string | null;
}

export interface ResolvedNotification {
  id: string;
  type: NotificationType;
  title: string;
  detail: string | null;
  /** Null when the target no longer resolves — rendered as a tombstone. */
  link: string | null;
  sender: NotificationSender;
  /** Always null when `sender` is `bilikha`, and for a person who is suspended. */
  actor: NotificationActor | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationListResult {
  data: ResolvedNotification[];
  total: number;
}
