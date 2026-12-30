# 0063. Uploads are kept small, and unused files are deleted every day

- **Status:** Accepted (reyxdz, 2026-12-30)
- **Date:** 2026-12-30
- **Amends:** [0021](./0021-image-storage-and-upload-path.md) — how hard photos
  are compressed · [0046](./0046-offers-and-profiles-carry-audio-video-and-pdf.md)
  and [0060](./0060-message-files-are-private-and-photos-audio-video-expire.md)
  — the largest video
- **Related:** [0057](./0057-new-accounts-are-verified-with-a-biliran-id.md) ·
  [issue #34](https://github.com/ELITES-ORG/bilikha/issues/34)

## Context

Storage is paid for by the gigabyte, and the first creatives are about to join.
Originals are never kept (ADR 0021), so a photo stored too large stays too
large: the time to choose a size is before people upload.

Photos already shrink on the person's device. Audio, video and PDFs are stored
exactly as they are picked, and one offer could hold two 300 MB videos.

A file can also be left behind: somebody closes the page during an upload, or
storage refuses a delete. `media:prune` removed those, but only when somebody
remembered to run it.

## Decision

**Photos are compressed at quality 0.75, and ID photos at 0.82.** Measured on
three detailed photos at 1600px, 0.75 is 29% smaller than 0.82 with no
difference we could see. An ID keeps the higher quality because an
administrator reads its small print.

**A video is at most 100 MB on an offer and 50 MB in a message**, down from 300
and 100. The time limits stay at 5 and 3 minutes. Videos already stored are not
affected.

**The API deletes unused files once a day**, and two minutes after it starts:
files at least 48 hours old that no row refers to, up to 200 a pass. It deletes
nothing when the database knows none of the stored files, because that is what
a swapped or empty database looks like. ID photos are never part of it; they
have their own pass (ADR 0057).

**A picture sent as JPEG gets a white background.** A browser that cannot make
WebP sends JPEG, which has no transparency and would turn a see-through logo
black.

## Alternatives considered

**Compress video now.** The largest saving, and still wanted. It has to happen
on the phone, because the server cannot hold a video, and it needs testing on
real phones. Rejected for this change: production accepts no video yet, so it
would delay the launch and save nothing. It comes before video is switched on.

**Smaller photos, 1280px instead of 1600px.** Saves more, and shows on a
laptop. For a photographer or a painter the picture is the pitch.

**Delete unused files with a scheduled job on the host.** Another thing to set
up and watch. The API already runs two passes like this one.

## Consequences

**Easier.** Each new photo costs less to store and to load. Nobody has to
remember the clean-up.

**Harder.** Five minutes of video fits in 100 MB only at about 2.6 Mbps, so a
long phone video has to be exported smaller first. A new column that names a
stored file must be added to `filesInUse` in
`backend/src/modules/media/orphans.ts`, or its files are deleted after 48 hours.

**To do once per environment:** run `npm run media:buckets`, so storage enforces
the new video sizes too. The API refuses a larger video either way.
