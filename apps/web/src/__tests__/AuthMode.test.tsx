import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const getHealth = vi.fn();

vi.mock('../lib/api', () => ({
  getHealth: (...args: unknown[]) => getHealth(...args),
  getLinks: vi.fn().mockResolvedValue([]),
  getLink: vi.fn().mockResolvedValue(null),
  createLink: vi.fn(),
  updateLink: vi.fn(),
  deleteLink: vi.fn(),
  getAnalytics: vi.fn(),
  login: vi.fn(),
  SHORT_DOMAIN: 'localhost:8788',
}));

import App from '../App';

function renderApp(initial = '/') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <App />
    </MemoryRouter>
  );
}

describe('auth mode', () => {
  it('goes straight to the dashboard when authRequired is false', async () => {
    localStorage.clear();
    getHealth.mockResolvedValue({ status: 'ok', authRequired: false });

    renderApp('/');

    await waitFor(() => expect(screen.getByText('go.ishance.com')).toBeInTheDocument());
    expect(screen.queryByPlaceholderText('Enter dashboard password')).toBeNull();
    expect(screen.queryByRole('button', { name: /logout/i })).toBeNull();
  });

  it('redirects /login to the dashboard when no password is needed', async () => {
    localStorage.clear();
    getHealth.mockResolvedValue({ status: 'ok', authRequired: false });

    renderApp('/login');

    await waitFor(() => expect(screen.getByText('go.ishance.com')).toBeInTheDocument());
    expect(screen.queryByPlaceholderText('Enter dashboard password')).toBeNull();
  });

  it('still shows the login screen when authRequired is true', async () => {
    localStorage.clear();
    getHealth.mockResolvedValue({ status: 'ok', authRequired: true });

    renderApp('/');

    await waitFor(() =>
      expect(screen.getByPlaceholderText('Enter dashboard password')).toBeInTheDocument()
    );
  });

  it('falls back to the login screen when the API is unreachable', async () => {
    localStorage.clear();
    getHealth.mockRejectedValue(new Error('network down'));

    renderApp('/');

    await waitFor(() =>
      expect(screen.getByPlaceholderText('Enter dashboard password')).toBeInTheDocument()
    );
  });
});
