/**
 * Story 16.3: `signingIn` is App holding the login screen up after a sign-in
 * was accepted, while the first screen's reads answer. The button keeps its
 * "Signing in..." text and spinner and the form stays disabled, so nothing
 * can be submitted twice and no other screen shows in between.
 *
 * The wait shows on the button that was pressed (DW-659): after "Continue with
 * Google" in the iPhone app, the one sign-in that comes back to this screen
 * already signed in, the Google button reads "Signing in..." and "Sign in"
 * stays plain.
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signInWithGoogle } from '../../../api/auth/actionService';
import { LoginScreen } from '../LoginScreen';

vi.mock('../../../api/auth/actionService', () => ({
  signIn: vi.fn(),
  signInWithGoogle: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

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

  // DW-659: in the iPhone app the Google sign-in answers with this screen still
  // up. App raises `signingIn` at the SIGNED_IN notification, which arrives
  // inside the code exchange, so before `signInWithGoogle` resolves null.
  it('shows the wait on the Google button alone after a Google sign-in', async () => {
    let answerGoogle: (answer: null) => void = () => {};
    vi.mocked(signInWithGoogle).mockReturnValue(
      new Promise((resolve) => {
        answerGoogle = resolve;
      })
    );
    const user = userEvent.setup();
    const { rerender } = render(<LoginScreen />);
    await user.click(screen.getByTestId('google-signin-button'));

    // Premise: the Google button was pressed and nothing has answered yet.
    const google = screen.getByTestId('google-signin-button');
    const submit = screen.getByTestId('submit-button');
    expect(google.textContent).toBe('Redirecting to Google...');
    expect(submit.textContent).toBe('Sign in');

    const expectWaitOnGoogleAlone = () => {
      expect(google.textContent).toBe('Signing in...');
      expect(within(google).getByTestId('google-signin-button-spinner')).toHaveClass(
        'animate-spin'
      );
      expect(google).toBeDisabled();
      expect(submit.textContent).toBe('Sign in');
      expect(screen.queryByTestId('submit-button-spinner')).toBeNull();
      expect(submit).toBeDisabled();
      expect(screen.getByRole('textbox', { name: 'Email' })).toBeDisabled();
      expect(screen.getByTestId('password-input')).toBeDisabled();
    };

    rerender(<LoginScreen signingIn />);
    expectWaitOnGoogleAlone();

    // The sign-in call itself answers: nothing on the screen changes.
    await act(async () => answerGoogle(null));
    expectWaitOnGoogleAlone();
  });
});
