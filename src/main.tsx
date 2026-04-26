import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
    },
  },
});

// Lazy-load routes for code splitting
const router = createBrowserRouter([
  {
    path: '/',
    lazy: () => import('./routes/_layout'),
    children: [
      { index: true, lazy: () => import('./routes/index') },
      { path: 'gl', lazy: () => import('./routes/gl') },
      { path: 'gl/new', lazy: () => import('./routes/gl.new') },
      { path: 'staging', lazy: () => import('./routes/staging') },
      { path: 'accounts', lazy: () => import('./routes/accounts') },
      { path: 'accounts/new', lazy: () => import('./routes/accounts.new') },
      { path: 'bills', lazy: () => import('./routes/bills') },
      { path: 'bills/new', lazy: () => import('./routes/bills.new') },
      { path: 'bills/:id', lazy: () => import('./routes/bills.$id') },
      { path: 'reconcile', lazy: () => import('./routes/reconcile') },
      { path: 'reports', lazy: () => import('./routes/reports') },
      { path: 'reports/:type', lazy: () => import('./routes/reports.$type') },
    ],
  },
  {
    path: '/login',
    lazy: () => import('./routes/login'),
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>
);
