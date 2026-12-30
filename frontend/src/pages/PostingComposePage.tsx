import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  ButtonLink,
  Card,
  Container,
  Eyebrow,
  Input,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from '@/components/ui';
import { Info } from 'lucide-react';
import { RegistrationStatusBanner } from '@/features/auth/RegistrationStatusBanner';
import { PesoInput } from '@/features/offers/PesoInput';
import {
  PostingNotFoundError,
  useCreatePosting,
  usePosting,
  useUpdatePosting,
} from '@/features/postings/api';
import { useCreativeDomains, useMunicipalities } from '@/features/taxonomy/api';
import {
  checkPosting,
  POSTING_BOXES,
  postingBox,
  type PostingBox,
} from '@/features/postings/posting-checks';
import { useT } from '@/i18n/i18n-context';
import { centavosToPesoInput, pesoInputToCentavos } from '@/lib/money';
import { readFormProblem, type FieldErrors } from '@/lib/form-errors';
import { useFormErrors } from '@/lib/use-form-errors';
import { pbBottomNav } from '@/lib/bottom-nav';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { IdRequiredNote } from '@/features/verification/IdRequiredNote';
import { useIdStanding } from '@/features/verification/useIdStanding';

export function PostingComposePage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const t = useT();
  const existing = usePosting(isEdit ? id : undefined);
  const create = useCreatePosting();
  const update = useUpdatePosting(id ?? '');
  const domains = useCreativeDomains();
  const municipalities = useMunicipalities();
  // A posting is public at once, so it needs a verified ID (ADR 0065).
  const { blocked } = useIdStanding();

  const [title, setTitle] = useState('');
  const [domainSlug, setDomainSlug] = useState('');
  const [subdomainSlug, setSubdomainSlug] = useState('');
  const [municipalitySlug, setMunicipalitySlug] = useState('');
  const [description, setDescription] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [hydrated, setHydrated] = useState(!isEdit);
  const { formRef, fieldErrors, showProblem, showErrors, clearError } = useFormErrors();

  const selectedDomain = useMemo(
    () => domains.data?.find((d) => d.slug === domainSlug),
    [domains.data, domainSlug],
  );

  useEffect(() => {
    if (!isEdit || !existing.data || hydrated) return;
    const row = existing.data;
    setTitle(row.title);
    setDomainSlug(
      domains.data?.find((d) => d.subdomains.some((s) => s.slug === row.subdomain.slug))?.slug ?? '',
    );
    setSubdomainSlug(row.subdomain.slug);
    setMunicipalitySlug(row.municipality.slug);
    setDescription(row.description ?? '');
    setBudgetMin(centavosToPesoInput(row.budgetMinCentavos));
    setBudgetMax(centavosToPesoInput(row.budgetMaxCentavos));
    setHydrated(true);
  }, [isEdit, existing.data, domains.data, hydrated]);

  if (isEdit && existing.isError && existing.error instanceof PostingNotFoundError) {
    return <NotFoundPage />;
  }

  /** A box's setter that also clears what was wrong with it. */
  function changing(set: (next: string) => void, ...boxes: PostingBox[]) {
    return (next: string) => {
      set(next);
      boxes.forEach(clearError);
    };
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();

    // The form is noValidate now that the sub-domain and municipality controls
    // are listboxes rather than native selects, so the browser no longer
    // enforces any of this.
    const problems = checkPosting({
      title,
      domainSlug,
      subdomainSlug,
      municipalitySlug,
      budgetMin,
      budgetMax,
      expiresInDays: isEdit ? null : expiresInDays,
    });
    const found: FieldErrors = {};
    for (const [box, key] of Object.entries(problems)) found[box] = t(key);
    if (showErrors(found)) return;

    const min = pesoInputToCentavos(budgetMin);
    const max = pesoInputToCentavos(budgetMax);

    const payload = {
      title: title.trim(),
      subdomainSlug,
      municipalitySlug,
      description: description.trim() || undefined,
      budgetMinCentavos: min,
      budgetMaxCentavos: max,
    };

    try {
      if (isEdit && id) {
        await update.mutateAsync({
          ...payload,
          budgetMinCentavos: min ?? null,
          budgetMaxCentavos: max ?? null,
        });
        toast.success('Posting updated');
        void navigate(`/postings/${id}`);
      } else {
        await create.mutateAsync({ ...payload, expiresInDays: Number(expiresInDays) });
        toast.success('Posting published');
        void navigate(`/postings/mine`);
      }
    } catch (err) {
      const problem = readFormProblem(err, POSTING_BOXES, postingBox);
      // One or the other: a pop-up only for what no box explains.
      if (problem.formError) toast.error(problem.formError);
      else showProblem(problem);
    }
  }

  const pending = create.isPending || update.isPending;
  const loadingForm = isEdit && existing.isPending;

  return (
    <>
      <RegistrationStatusBanner />
      <main className={pbBottomNav}>
        <Container width="narrow" className="py-(--section-gap)">
          <Eyebrow>{isEdit ? 'Edit posting' : 'Post work'}</Eyebrow>
          <h1 className="u-display mt-4 text-3xl text-ink md:text-4xl">
            {isEdit ? 'Update your posting' : 'Describe the work you need'}
          </h1>
          <p className="mt-4 flex max-w-xl items-start gap-2.5 rounded-sm bg-primary-soft px-4 py-3 text-sm text-navy-800">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Creatives whose sub-domains match will see this on their Home feed.
          </p>

          {loadingForm && <Skeleton className="mt-10 h-96 w-full" />}

          {!loadingForm && blocked && <IdRequiredNote action="post" className="mt-8" />}

          {!loadingForm && !blocked && (
            <Card as="section" className="mt-8 p-5 sm:p-8">
              <form
                ref={formRef}
                onSubmit={(e) => void onSubmit(e)}
                className="space-y-6"
                noValidate
              >
                <Input
                  label="Title"
                  required
                  minLength={3}
                  maxLength={80}
                  value={title}
                  onChange={(e) => changing(setTitle, 'title')(e.target.value)}
                  error={fieldErrors.title}
                />

                <Select
                  label="Domain"
                  required
                  value={domainSlug}
                  placeholder="Choose a domain"
                  onValueChange={(next) => {
                    setDomainSlug(next);
                    setSubdomainSlug('');
                    clearError('domainSlug');
                    clearError('subdomainSlug');
                  }}
                  error={fieldErrors.domainSlug}
                  options={(domains.data ?? []).map((d) => ({ value: d.slug, label: d.name }))}
                />

                <Select
                  label="Sub-domain"
                  required
                  value={subdomainSlug}
                  placeholder="Choose a sub-domain"
                  disabled={!selectedDomain}
                  onValueChange={changing(setSubdomainSlug, 'subdomainSlug')}
                  error={fieldErrors.subdomainSlug}
                  options={(selectedDomain?.subdomains ?? []).map((sd) => ({
                    value: sd.slug,
                    label: sd.name,
                  }))}
                />

                <Select
                  label="Municipality (where the work is)"
                  required
                  value={municipalitySlug}
                  placeholder="Choose a municipality"
                  onValueChange={changing(setMunicipalitySlug, 'municipalitySlug')}
                  error={fieldErrors.municipalitySlug}
                  options={(municipalities.data ?? []).map((m) => ({
                    value: m.slug,
                    label: m.name,
                  }))}
                />

                <Textarea
                  label="Description"
                  maxLength={2000}
                  rows={5}
                  value={description}
                  onChange={(e) => changing(setDescription, 'description')(e.target.value)}
                  error={fieldErrors.description}
                />

                <fieldset className="grid gap-3">
                  <legend className="text-sm font-semibold text-ink">Budget (optional)</legend>
                  <div className="grid grid-cols-2 gap-3">
                    <PesoInput
                      label="Minimum"
                      value={budgetMin}
                      onValueChange={changing(setBudgetMin, 'budgetMin', 'budgetMax')}
                      error={fieldErrors.budgetMin}
                    />
                    <PesoInput
                      label="Maximum"
                      value={budgetMax}
                      onValueChange={changing(setBudgetMax, 'budgetMax')}
                      error={fieldErrors.budgetMax}
                    />
                  </div>
                </fieldset>

                {!isEdit && (
                  <Input
                    label="How long to run (days)"
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={expiresInDays}
                    onChange={(e) => changing(setExpiresInDays, 'expiresInDays')(e.target.value)}
                    error={fieldErrors.expiresInDays}
                  />
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-hairline pt-6 sm:flex-row sm:justify-end">
                  <ButtonLink
                    to={isEdit && id ? `/postings/${id}` : '/postings/mine'}
                    variant="secondary"
                    size="lg"
                  >
                    Cancel
                  </ButtonLink>
                  <Button type="submit" variant="accent" size="lg" loading={pending}>
                    {isEdit ? 'Save changes' : 'Publish posting'}
                  </Button>
                </div>
              </form>
            </Card>
          )}

          <p className="mt-8 text-sm text-ink-muted">
            <Link to="/postings/mine" className="link-underline text-navy-700">
              Your postings
            </Link>
          </p>
        </Container>
      </main>
    </>
  );
}
