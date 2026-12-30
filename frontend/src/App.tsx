import { lazy, Suspense } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BottomNav } from '@/components/BottomNav';
import { CloseErrorsOnNavigate } from '@/components/CloseErrorsOnNavigate';
import { NewBuildNotice } from '@/components/NewBuildNotice';
import { RouteFallback } from '@/components/RouteFallback';
import {
  BootCurtain,
  PageTransitionGate,
  PageTransitions,
} from '@/components/page-transition/PageTransition';
import { ScrollOnNavigate } from '@/components/ScrollOnNavigate';
import { SiteLayout } from '@/components/SiteLayout';
import { PinnedBanners } from '@/components/PinnedBanners';
import { ToastProvider } from '@/components/ui';
import { I18nProvider } from '@/i18n/I18nProvider';
import { withSection } from '@/i18n/sections';
import { queryClient } from '@/lib/query-client';
import { useRememberSession } from '@/features/auth/api';
import { RequireAdmin } from '@/features/auth/RequireAdmin';
import { RequireAuth } from '@/features/auth/RequireAuth';

/*
 * Eager: first paint and the common browse path (plan 0031 rule 3).
 * DirectoryPage stays eager — signed-in `/` redirects there, and splitting it
 * would add a round trip to the most common entry. Measured both ways in the
 * plan progress notes.
 */
/*
 * Eager: first paint and the common browse path (plan 0031 rule 3).
 * DirectoryPage stays eager — signed-in `/` redirects there, and splitting it
 * saves only ~3 KB gzip while adding a round trip to the most common entry.
 * Measured both ways: eager 302.41/88.13 gzip; lazy 287.03/85.14 gzip.
 */
import { HomeRoute } from '@/pages/HomeRoute';
import { DirectoryPage } from '@/pages/DirectoryPage';
import { CreativesPage } from '@/pages/CreativesPage';
import { CreativeProfilePage } from '@/pages/CreativeProfilePage';
import { OfferDetailPage } from '@/pages/OfferDetailPage';
import { PostingDetailPage } from '@/pages/PostingDetailPage';
import { LoginPage } from '@/pages/LoginPage';
import { MessagesEmptyPane, MessagesLayout } from '@/pages/MessagesLayout';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const AdminLayout = lazy(() =>
  import('@/pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const AdminCreativesPage = lazy(() =>
  import('@/pages/admin/AdminCreativesPage').then((m) => ({ default: m.AdminCreativesPage })),
);
const AdminOffersPage = lazy(() =>
  import('@/pages/admin/AdminOffersPage').then((m) => ({ default: m.AdminOffersPage })),
);
const AdminPeoplePage = lazy(() =>
  import('@/pages/admin/AdminPeoplePage').then((m) => ({ default: m.AdminPeoplePage })),
);
const AdminAccountsPage = lazy(() =>
  import('@/pages/admin/AdminAccountsPage').then((m) => ({ default: m.AdminAccountsPage })),
);
const AdminRatingsPage = lazy(() =>
  import('@/pages/admin/AdminRatingsPage').then((m) => ({ default: m.AdminRatingsPage })),
);
const AdminTaxonomyPage = lazy(() =>
  import('@/pages/admin/AdminTaxonomyPage').then((m) => ({ default: m.AdminTaxonomyPage })),
);
const AdminProfilePage = lazy(() =>
  import('@/pages/admin/AdminProfilePage').then((m) => ({ default: m.AdminProfilePage })),
);
const AdminIdReviewPage = lazy(() =>
  import('@/pages/admin/AdminIdReviewPage').then((m) => ({ default: m.AdminIdReviewPage })),
);
const AdminOrganizationsPage = lazy(() =>
  import('@/pages/admin/AdminOrganizationsPage').then((m) => ({ default: m.AdminOrganizationsPage })),
);

/*
 * Lazy: organisations are a minority of pages, and none of them is a first
 * load. Their strings come with them, as the legal pages' do (ADR 0055).
 */
const OrganizationPage = lazy(() =>
  import('@/pages/organizations/OrganizationPage')
    .then(withSection('organizations'))
    .then((m) => ({ default: m.OrganizationPage })),
);
const FoundOrganizationPage = lazy(() =>
  import('@/pages/organizations/FoundOrganizationPage')
    .then(withSection('organizations'))
    .then((m) => ({ default: m.FoundOrganizationPage })),
);
const ManageOrganizationPage = lazy(() =>
  import('@/pages/organizations/ManageOrganizationPage')
    .then(withSection('organizations'))
    .then((m) => ({ default: m.ManageOrganizationPage })),
);

/*
 * Lazy: read once, by a minority of visitors, and long. Exactly what plan 0031
 * splits — nobody pays for the privacy notice on their way to the directory.
 * Their strings come with them, and a reader who chose Waray or Filipino gets
 * the page once, in that language (`withSection`, ADR 0055).
 */
const PrivacyPage = lazy(() =>
  import('@/pages/legal/PrivacyPage')
    .then(withSection('legal'))
    .then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import('@/pages/legal/TermsPage')
    .then(withSection('legal'))
    .then((m) => ({ default: m.TermsPage })),
);

const AccountPage = lazy(() =>
  import('@/pages/account/AccountPage')
    .then(withSection('account'))
    .then((m) => ({ default: m.AccountPage })),
);
const WorkPage = lazy(() =>
  import('@/pages/account/WorkPage')
    .then(withSection('account'))
    .then((m) => ({ default: m.WorkPage })),
);
// The offer editor's copy is a catalogue section of its own (ADR 0055).
const OffersSettingsPage = lazy(() =>
  import('@/pages/account/OffersSettingsPage')
    .then(withSection('account'))
    .then(withSection('offers'))
    .then((m) => ({ default: m.OffersSettingsPage })),
);
const ProfileSettingsPage = lazy(() =>
  import('@/pages/account/ProfileSettingsPage')
    .then(withSection('account'))
    .then((m) => ({ default: m.ProfileSettingsPage })),
);
const SecuritySettingsPage = lazy(() =>
  import('@/pages/account/SecuritySettingsPage').then((m) => ({ default: m.SecuritySettingsPage })),
);
const ForcePasswordChangePage = lazy(() =>
  import('@/pages/account/ForcePasswordChangePage').then((m) => ({
    default: m.ForcePasswordChangePage,
  })),
);

const AgreementPage = lazy(() =>
  import('@/pages/AgreementPage').then((m) => ({ default: m.AgreementPage })),
);
const ConversationPage = lazy(() =>
  import('@/pages/ConversationPage')
    .then(withSection('messages'))
    .then(withSection('conversation'))
    .then((m) => ({ default: m.ConversationPage })),
);
const HistoryPage = lazy(() =>
  import('@/pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const MyPostingsPage = lazy(() =>
  import('@/pages/MyPostingsPage')
    .then(withSection('my-postings'))
    .then((m) => ({ default: m.MyPostingsPage })),
);
const PostingComposePage = lazy(() =>
  import('@/pages/PostingComposePage').then((m) => ({ default: m.PostingComposePage })),
);
const RegisterPage = lazy(() =>
  import('@/pages/RegisterPage')
    .then(withSection('register'))
    .then((m) => ({ default: m.RegisterPage })),
);
const StyleGuidePage = lazy(() =>
  import('@/pages/StyleGuidePage').then((m) => ({ default: m.StyleGuidePage })),
);
const IntentPage = lazy(() =>
  import('@/pages/onboarding/IntentPage').then((m) => ({ default: m.IntentPage })),
);
// Its copy is a catalogue section of its own, loaded with it (ADR 0055).
const IdStepPage = lazy(() =>
  import('@/pages/onboarding/IdStepPage')
    .then(withSection('verification'))
    .then((m) => ({ default: m.IdStepPage })),
);
const ProfileSetupPage = lazy(() =>
  import('@/pages/onboarding/ProfileSetupPage').then((m) => ({ default: m.ProfileSetupPage })),
);
const ProfileSubmittedPage = lazy(() =>
  import('@/pages/onboarding/ProfileSubmittedPage').then((m) => ({
    default: m.ProfileSubmittedPage,
  })),
);

/**
 * Mounted inside the providers so it can watch the session query. It renders
 * nothing; it only keeps the device hint in step with the server's answer.
 */
function SessionMemory() {
  useRememberSession();
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/*
        Above the router so a language change re-renders every screen, and
        outside ToastProvider for no reason beyond reading order — neither
        depends on the other (ADR 0055).
      */}
      <I18nProvider>
        <ToastProvider>
        <BrowserRouter>
          <ScrollOnNavigate />
          <CloseErrorsOnNavigate />
          <PinnedBanners />
          {/*
            One Suspense high up for the routes outside SiteLayout. BottomNav
            sits outside the routes and SiteHeader inside SiteLayout, so neither
            is remounted on navigation. Fallback is never null (plan 0031 rule 1).
            The gate holds a back press's page here while its curtain comes down.
          */}
          <Suspense fallback={<RouteFallback />}>
            <PageTransitionGate />
            <Routes>
              <Route path="/" element={<HomeRoute />} />
              {/* Every page with the site header: rendered once by SiteLayout. */}
              <Route element={<SiteLayout />}>
                <Route path="/directory" element={<DirectoryPage />} />
                <Route path="/creatives" element={<CreativesPage />} />
                <Route path="/creatives/:slug" element={<CreativeProfilePage />} />
                <Route
                  path="/organizations/new"
                  element={
                    <RequireAuth>
                      <FoundOrganizationPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/organizations/:slug/manage"
                  element={
                    <RequireAuth>
                      <ManageOrganizationPage />
                    </RequireAuth>
                  }
                />
                <Route path="/organizations/:slug" element={<OrganizationPage />} />
                <Route path="/offers/:id" element={<OfferDetailPage />} />
                <Route
                  path="/postings/new"
                  element={
                    <RequireAuth>
                      <PostingComposePage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/postings/mine"
                  element={
                    <RequireAuth>
                      <MyPostingsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/postings/:id/edit"
                  element={
                    <RequireAuth>
                      <PostingComposePage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/postings/:id"
                  element={
                    <RequireAuth>
                      <PostingDetailPage />
                    </RequireAuth>
                  }
                />
                {/*
                  One frame for the inbox and a thread: a split view from lg,
                  one screen at a time below it. The child keeps its absolute
                  path — React Router allows it under a matching parent.
                */}
                <Route
                  path="/messages"
                  element={
                    <RequireAuth>
                      <MessagesLayout />
                    </RequireAuth>
                  }
                >
                  <Route index element={<MessagesEmptyPane />} />
                  <Route path="/messages/:id" element={<ConversationPage />} />
                </Route>
                <Route
                  path="/agreements/:id"
                  element={
                    <RequireAuth>
                      <AgreementPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/history"
                  element={
                    <RequireAuth>
                      <HistoryPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <RequireAuth>
                      <NotificationsPage />
                    </RequireAuth>
                  }
                />
                <Route path="/inbox" element={<Navigate to="/messages" replace />} />
                <Route path="/inquiries" element={<Navigate to="/messages" replace />} />
                <Route
                  path="/account"
                  element={
                    <RequireAuth>
                      <AccountPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/account/work"
                  element={
                    <RequireAuth>
                      <WorkPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/account/profile"
                  element={
                    <RequireAuth>
                      <ProfileSettingsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/account/offers"
                  element={
                    <RequireAuth>
                      <OffersSettingsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/account/security"
                  element={
                    <RequireAuth>
                      <SecuritySettingsPage />
                    </RequireAuth>
                  }
                />
                {/*
                  Public on purpose: registration asks you to accept both before
                  you have an account, so both must be readable without one.
                */}
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
              </Route>
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/welcome"
                element={
                  <RequireAuth>
                    <IntentPage />
                  </RequireAuth>
                }
              />
              {/*
                Where a person sends their ID: before their page goes public, a
                work agreement or a job post, or whenever they like (ADR 0065).
              */}
              <Route
                path="/welcome/id"
                element={
                  <RequireAuth>
                    <IdStepPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/welcome/profile"
                element={
                  <RequireAuth>
                    <ProfileSetupPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/welcome/submitted"
                element={
                  <RequireAuth>
                    <ProfileSubmittedPage />
                  </RequireAuth>
                }
              />
              <Route path="/login" element={<LoginPage />} />
              {/*
                Where RequireAuth sends an account whose password an
                administrator reset. Inside RequireAuth so it still needs a
                session, and deliberately outside the account layout — there is
                nothing else to navigate to (ADR 0051).
              */}
              <Route
                path="/change-password"
                element={
                  <RequireAuth>
                    <ForcePasswordChangePage />
                  </RequireAuth>
                }
              />
              {/*
                RequireAdmin wraps the lazy layout so a bounce never downloads
                the admin chunk.
              */}
              <Route
                path="/admin"
                element={
                  <RequireAdmin>
                    <AdminLayout />
                  </RequireAdmin>
                }
              >
                {/*
                  By subject (ADR 0059). /admin opens the first section of
                  work; the old addresses lead to where their work moved.
                */}
                <Route index element={<Navigate to="/admin/creatives" replace />} />
                <Route path="creatives" element={<AdminCreativesPage />} />
                <Route path="offers" element={<AdminOffersPage />} />
                <Route path="organizations" element={<AdminOrganizationsPage />} />
                <Route path="people" element={<AdminPeoplePage />} />
                <Route path="reports" element={<AdminRatingsPage />} />
                <Route path="people/ids/:id" element={<AdminIdReviewPage />} />
                <Route path="accounts" element={<AdminAccountsPage />} />
                <Route path="taxonomy" element={<AdminTaxonomyPage />} />
                <Route path="media" element={<Navigate to="/admin/offers" replace />} />
                <Route path="ratings" element={<Navigate to="/admin/reports" replace />} />
                <Route path="profiles/:id" element={<AdminProfilePage />} />
              </Route>
              {/* Internal design-system reference. Not linked from the product. */}
              <Route path="/styleguide" element={<StyleGuidePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
          <BottomNav />
          <PageTransitions />
          <BootCurtain />
          <NewBuildNotice />
          <SessionMemory />
        </BrowserRouter>
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
