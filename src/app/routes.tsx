import type { RouteObject } from 'react-router';
import { Loading } from '../shared/components/PageState.tsx';
import { HomePage } from './HomePage.tsx';
import { NotFoundPage } from './NotFoundPage.tsx';
import { RouteErrorPage } from './RouteErrorPage.tsx';

// Guest URLs are provisional: slug and routing are still open (ADR-OQ-15).
// Owner and Guest areas are separate lazy chunks.
export const routes: RouteObject[] = [
  {
    HydrateFallback: Loading,
    ErrorBoundary: RouteErrorPage,
    children: [
      { index: true, Component: HomePage },
      {
        path: 'owner',
        lazy: async () => ({
          Component: (await import('../owner/OwnerLayout.tsx')).OwnerLayout,
        }),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('../owner/pages/DashboardPage.tsx')).DashboardPage,
            }),
          },
          {
            path: 'sign-in',
            lazy: async () => ({
              Component: (await import('../owner/pages/OwnerSignInPage.tsx')).OwnerSignInPage,
            }),
          },
          {
            path: 'invitations',
            lazy: async () => ({
              Component: (await import('../owner/pages/InvitationsPage.tsx')).InvitationsPage,
            }),
          },
          {
            path: 'invitations/:invitationId/edit',
            lazy: async () => ({
              Component: (await import('../owner/pages/InvitationEditPage.tsx')).InvitationEditPage,
            }),
          },
          {
            path: 'invitations/:invitationId',
            lazy: async () => ({
              Component: (await import('../owner/pages/InvitationPage.tsx')).InvitationPage,
            }),
          },
        ],
      },
      {
        path: 'i/:invitationRef',
        lazy: async () => ({
          Component: (await import('../guest/GuestLayout.tsx')).GuestLayout,
        }),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('../guest/pages/GuestInvitationPage.tsx'))
                .GuestInvitationPage,
            }),
          },
          {
            path: 'memories',
            lazy: async () => ({
              Component: (await import('../guest/pages/GuestMemoriesPage.tsx')).GuestMemoriesPage,
            }),
          },
          {
            path: 'login',
            lazy: async () => ({
              Component: (await import('../guest/pages/GuestLoginPage.tsx')).GuestLoginPage,
            }),
          },
          {
            path: 'album',
            lazy: async () => ({
              Component: (await import('../guest/pages/GuestAlbumPage.tsx')).GuestAlbumPage,
            }),
          },
        ],
      },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
