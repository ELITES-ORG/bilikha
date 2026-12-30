import { Link, useSearchParams } from 'react-router-dom';
import { RegistrationStatusBanner } from '@/features/auth/RegistrationStatusBanner';
import { idStepPathFor } from '@/features/verification/status';
import { useIdStanding } from '@/features/verification/useIdStanding';
import { ButtonLink, Container, Eyebrow } from '@/components/ui';
import { safeReturnPath } from '@/lib/return-path';

export function ProfileSubmittedPage() {
  const [searchParams] = useSearchParams();
  const next = safeReturnPath(searchParams.get('next'), '');
  // A page goes public only once its owner's ID is verified (ADR 0065).
  const needsId = useIdStanding().standing === 'needed';

  return (
    <div className="min-h-page bg-paper">
      <header className="border-b border-hairline">
        <Container width="narrow" className="flex h-16 items-center">
          <Link to="/" className="u-display text-xl font-semibold text-ink">
            Bilikha
          </Link>
        </Container>
      </header>
      {/* The page itself asks for the ID, so the banner would only say it twice. */}
      {!needsId && <RegistrationStatusBanner />}

      <main>
        <Container width="narrow" className="py-(--section-gap)">
          <Eyebrow>{needsId ? 'One step left' : 'Submitted'}</Eyebrow>
          <h1 className="u-display mt-3 text-3xl text-ink md:text-4xl">
            {needsId ? 'Your page is ready. Add your ID to publish it' : 'Your profile is being reviewed'}
          </h1>
          <p className="mt-4 max-w-xl text-md text-ink-muted">
            {needsId
              ? 'Everyone offering work on Bilikha shows an ID from Biliran, so clients know who they are hiring. Your page appears in the directory once an administrator has checked both.'
              : 'It will appear in the directory once an administrator publishes it. The status banner above stays with you until then.'}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {needsId ? (
              <ButtonLink to={idStepPathFor(next || '/account')}>Add your ID</ButtonLink>
            ) : next ? (
              <ButtonLink to={next}>Continue where you left off</ButtonLink>
            ) : (
              <ButtonLink to="/directory">Browse the directory</ButtonLink>
            )}
            <ButtonLink to="/account" variant="secondary">
              {needsId ? 'Do this later' : 'Go to your account'}
            </ButtonLink>
          </div>
        </Container>
      </main>
    </div>
  );
}
