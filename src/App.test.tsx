import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders court and exposes debug API', async () => {
    render(<App />);
    expect(screen.getByText(/Morning Bug Court/)).toBeInTheDocument();
    expect(window.__APP_DEBUG__).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /repair/i }));
    expect(screen.getAllByText(/private witness jar|repair patch/i).length).toBeGreaterThan(0);
  });
});
