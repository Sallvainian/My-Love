/**
 * Story 16.3: `signingIn` is App holding the login screen up after a sign-in
 * was accepted, while the first screen's reads answer. The button keeps its
 * "Signing in..." text and spinner and the form stays disabled, so nothing
 * can be submitted twice and no other screen shows in between.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginScreen } from '../LoginScreen';

vi.mock('../../../api/auth/actionService', () => ({
  signIn: vi.fn(),
  signInWithGoogle: vi.fn(),
}));

afterEach(cleanup);

describe('LoginScreen signingIn', () => {
  it('shows "Signing in..." with the spinner and disables the whole form while true', () => {
    render(<LoginScreen signingIn />);

    const button = screen.getByTestId('submit-button');
    expect(button).toHaveTextContent('Signing in...');
    expect(screen.getByTestId('submit-button-spinner')).toBeInTheDocument();
    expect(button).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeDisabled();
    expect(screen.getByTestId('password-input')).toBeDisabled();
    expect(screen.getByTestId('google-signin-button')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Contact admin' })).toBeDisabled();
  });

  it('shows "Sign in" and an enabled form when false or left out', () => {
    const { rerender } = render(<LoginScreen signingIn={false} />);

    expect(screen.getByTestId('submit-button')).toHaveTextContent('Sign in');
    expect(screen.getByTestId('submit-button').textContent).not.toContain('Signing in');
    expect(screen.queryByTestId('submit-button-spinner')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeEnabled();
    expect(screen.getByTestId('google-signin-button')).toBeEnabled();

    rerender(<LoginScreen />);
    expect(screen.getByTestId('submit-button')).toHaveTextContent('Sign in');
    expect(screen.queryByTestId('submit-button-spinner')).toBeNull();
  });

  it('goes back to "Sign in" when it turns false again', () => {
    const { rerender } = render(<LoginScreen signingIn />);
    expect(screen.getByTestId('submit-button')).toHaveTextContent('Signing in...');

    rerender(<LoginScreen signingIn={false} />);
    expect(screen.getByTestId('submit-button')).toHaveTextContent('Sign in');
    expect(screen.queryByTestId('submit-button-spinner')).toBeNull();
  });
});
