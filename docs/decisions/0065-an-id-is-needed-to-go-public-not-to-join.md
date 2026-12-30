# 0065. An ID is needed to go public or make an agreement, not to join

- **Status:** Accepted (reyxdz, 2026-12-30)
- **Date:** 2026-12-30
- **Amends:** [0057](./0057-new-accounts-are-verified-with-a-biliran-id.md) —
  points 1, 2 and 3: when an ID is asked for, what waits for it, and what *try
  again* does. [0058](./0058-content-waits-for-approval-beside-what-is-public.md):
  approving a profile now needs its owner's ID verified
- **Related:** [0020](./0020-location-required-biliran-only.md) ·
  [issue #152](https://github.com/ELITES-ORG/bilikha/issues/152)

## Context

[0057](./0057-new-accounts-are-verified-with-a-biliran-id.md) asked every new
account for a photo of an ID straight after registering, and let it only browse
until an administrator had checked it. Before inviting creatives widely, that
order looked wrong: it asks for a government ID before the person has seen
anything Bilikha does for them, and a registry with no creatives is of no use to
anyone.

Clients come first all the same: whoever finds a creative on Bilikha should be
able to trust that they are a real person from Biliran.

## Decision

1. **A creative's page goes public only once its owner's ID is verified.** They
   build it freely, offers and photos included, and are asked for the ID when it
   is ready. An administrator cannot approve the page before that
   (`409 CONFLICT`). Offers and organisations follow, because neither is public
   without a published page behind it.
2. **A decline takes a published page back to review**, so what is public is
   always somebody verified. A page published before this rule stays public until
   its owner's ID is declined.
3. **A verified ID is also needed for four requests:** sending a work agreement,
   accepting one, and creating or editing a job post. Both sides of an agreement
   need it. A job post is public at once, with no approval, so the ID is what
   stops a fake one. Asking for changes to an agreement, and closing or deleting
   a job post, do not need it.
4. **Everything else opens at registration.** Registration writes no
   `id_verifications` row, and there is no browse-only state any more.
5. **`requireVerifiedId` enforces it** on those four routes, after `requireAuth` and
   before any rate limiter, answering `403 ID_REQUIRED`. It reads the latest row
   on every request.
6. **The rule is the same for every account.** No row means no ID sent yet,
   including for accounts from before 0057, which were never asked for one. A
   `pending` row without photos, which registration used to write, means the
   same.
7. **An ID can be sent at any time,** one at a time. A creative whose page waits
   for one is reminded; for the rest, the screens that need it ask, and the
   account page offers it.
8. ***Try again* no longer signs the person out.** They stay signed in and a
   banner asks for the ID again. *Not from Biliran* still ends the sessions and
   closes the account, with one appeal, as in 0057.

How an ID is stored, who sees it, when it is deleted, and how a repeated one is
recognised do not change.

## Alternatives considered

- **Keep asking at registration, with a better explanation.** The request comes
  before any reason to trust Bilikha, whatever the words around it.
- **Ask only at an agreement or a job post, with a "Verified" badge for whoever
  sends one early.** The first version of this decision. Clients would have had to
  read a badge to know whom to trust; now everyone they find is verified, and the
  badge would say nothing.
- **Ask before a creative can build a page.** Same request, before the person has
  anything of their own to publish.
- **Ask only the creative for an ID.** The client is the one who owes the money,
  and the creative has as much reason to know they are real.
- **Let job posts through without an ID.** They are public without anyone looking
  first. Reviewing each one instead would add a queue and a wait to every post.
- **Limit how many new people an unverified account may message.** Offered and
  turned down by reyxdz: the 60 messages an hour that already apply are enough
  for now.
- **Ask when an agreement is finished, not when it is accepted.** By then the
  terms are frozen with a person nobody checked.

## Consequences

**Good.** Joining takes no document, and the request comes with a reason: the page
is ready. Everyone in the directory is verified. An ID is held only for people who
publish, make an agreement or post a job, so Bilikha holds fewer of them.

**Bad.** Until then, Bilikha takes a person's
word for where they live and how old they are, and one person can hold several
accounts: a repeated ID is only recognised once it is sent. An administrator has
to check an ID before the page, and may have to while a client waits to accept, so
the queue should be looked at daily. Some people will build a page and never send
an ID; their pages stay in the queue, marked. Someone may build a profile and later be declined as *not from
Biliran*, which closes an account with work in it.

**Decided by reyxdz (2026-12-30):** a page goes public only with a verified ID;
both sides of an agreement and every job post
need a verified ID; no extra message limit; *not from Biliran* still closes the
account. What *try
again* does, and a decline taking a published page back to review, are technical
calls.
