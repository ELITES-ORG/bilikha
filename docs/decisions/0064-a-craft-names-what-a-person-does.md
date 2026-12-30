# 0064. A craft names what a person does

- **Status:** Accepted (reyxdz, 2026-12-30)
- **Date:** 2026-12-30
- **Amends:** [0054](./0054-organisations-are-teams-of-creatives.md) — what an
  organisation picks as its forte
- **Related:** [0049](./0049-the-database-is-the-taxonomy-source-of-truth.md) ·
  [Extend the taxonomy](../guides/extend-the-taxonomy.md)

## Context

The first 81 crafts followed the examples in RA 11904, which describes an
industry, not a directory of people for hire. So the list held companies and
places (Broadcasting Stations, Cultural Festivals), near-duplicates (Authors and
Novelists) and vague titles (Communication Specialists). Everyday work was
missing: nobody could register as a video editor, a singer, a make-up artist or
a website developer.

Production had two creative profiles when this was decided. Changing the list
gets harder with every creative who picks from it.

## Decision

**The nine domains stay. The crafts under them are ours, and each one names what
a person does.**

- 39 crafts are new, 15 get a clearer name and 29 leave the list, which makes 91.
- The crafts that leave are archived (ADR 0049). Whoever has one keeps it, and
  nobody new can pick it.
- Seven of them have a clear replacement, such as Novelists, now Authors and
  Writers. Profiles, organisations, offers, postings and search words move to it.
- Slugs do not change, even where the name does.
- An organisation picks what its people do, such as Filmmakers. Its page already
  says that it is a team.
- "Interior and Spatial Planners" keeps its name, because interior designer is a
  licensed title in the Philippines.

Migration `0044_practical_crafts.sql` changes a database that already has the
first list. `taxonomy-data.ts` holds the new one.

## Alternatives considered

- **Only add what is missing.** Leaves companies and duplicates in a picker
  that people read on a phone.
- **Keep the company crafts, for organisations only.** Needs a second kind of
  craft and two pickers, for a handful of names.
- **Change it by hand at `/admin/taxonomy`.** 80 edits, on staging and again on
  production, with no test, and no way to move people off a merged craft.

## Consequences

- People can find, and register as, the work that is asked for most.
- The crafts no longer match the examples in the law one by one. A report by
  domain still works; a report by the law's own examples would need a mapping.
- The list is one judgement about Biliran. The searches that find nothing
  ([guide](../guides/extend-the-taxonomy.md)) show what it still lacks.
- An organisation that held a merged craft can end up with a craft in a third
  domain. It is asked to choose again the next time it edits its page.
