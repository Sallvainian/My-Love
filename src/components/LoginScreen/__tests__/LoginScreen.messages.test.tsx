/**
 * The sign-in screen's own messages and controls (story 17.13, the trace's
 * AUTH-01, AUTH-02 and AUTH-04): which buttons it has and that none resets a
 * password, when "Sign in" can be pressed, and the sentence each failed
 * attempt shows.
 *
 * The under-6-characters password message is the screen's own too (DW-675):
 * the password field carries no `minLength`, so the browser's bubble never
 * stops a typed short password before the screen's check runs. So is the
 * invalid-email message (DW-715): the form is `noValidate`, so the email
 * field's format check never stops a typed address with no @ first.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearSignOutNotice } from '../../../services/signOutNotice';
import { LoginScreen } from '../LoginScreen';

const actions = vi.hoisted(() => ({
  signIn: vi.fn(),
  signInWithGoogle: vi.fn(),
}));

vi.mock('../../../api/auth/actionService', () => ({
  signIn: actions.signIn,
  signInWithGoogle: actions.signInWithGoogle,
}));

afterEach(() => {
  cleanup();
  clearSignOutNotice();
  vi.clearAllMocks();
});

const EMAIL = 'person@example.com';
const PASSWORD = 'secret-pass';

/** Type a well-shaped email and password, then press "Sign in". */
async function submitCredentials(user: UserEvent) {
  await user.type(screen.getByRole('textbox', { name: 'Email' }), EMAIL);
  await user.type(screen.getByLabelText('Password'), PASSWORD);
  await user.click(screen.getByTestId('submit-button'));
}

/** The whole text of the error box, once it shows. */
async function shownError() {
  return (await screen.findByTestId('login-error')).textContent;
}

/** Every control on the screen, by role: two buttons, no link, no reset wording. */
function expectOnlySignInControls() {
  expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Sign in',
    'Continue with Google',
  ]);
  expect(screen.queryAllByRole('link')).toEqual([]);
  expect(screen.getByTestId('login-screen').textContent).not.toMatch(/forgot|reset/i);
}

describe('LoginScreen messages and controls', () => {
  it('offers Sign in and Continue with Google and no way to reset a password', async () => {
    const user = userEvent.setup();
    actions.signIn.mockResolvedValue({
      user: null,
      session: null,
      error: { message: 'Invalid login credentials' },
    });
    render(<LoginScreen />);

    expectOnlySignInControls();

    // A refused sign-in is where a reset link usually appears.
    await submitCredentials(user);
    expect(await shownError()).toBe('Invalid email or password. Please try again.');
    expectOnlySignInControls();
  });

  it('keeps Sign in disabled until both fields are filled', async () => {
    const user = userEvent.setup();
    render(<LoginScreen />);
    const email = screen.getByRole('textbox', { name: 'Email' });
    const password = screen.getByLabelText('Password');
    const submit = screen.getByTestId('submit-button');

    expect(email).toHaveValue('');
    expect(password).toHaveValue('');
    expect(submit).toBeDisabled();

    await user.type(email, EMAIL);
    expect(email).toHaveValue(EMAIL);
    expect(submit).toBeDisabled();

    await user.clear(email);
    await user.type(password, PASSWORD);
    expect(email).toHaveValue('');
    expect(password).toHaveValue(PASSWORD);
    expect(submit).toBeDisabled();

    await user.type(email, EMAIL);
    expect(email).toHaveValue(EMAIL);
    expect(submit).toBeEnabled();
  });

  it('tells a typed password under 6 characters it is too short and sends nothing', async () => {
    const user = userEvent.setup();
    render(<LoginScreen />);

    await user.type(screen.getByRole('textbox', { name: 'Email' }), EMAIL);
    await user.type(screen.getByLabelText('Password'), '12345');
    await user.click(screen.getByTestId('submit-button'));

    expect(await shownError()).toBe('Password must be at least 6 characters');
    expect(actions.signIn).not.toHaveBeenCalled();
    const submit = screen.getByTestId('submit-button');
    expect(submit).toHaveTextContent('Sign in');
    expect(submit).toBeEnabled();
  });

  it('tells a typed email with no @ it is not valid and sends nothing', async () => {
    const user = userEvent.setup();
    render(<LoginScreen />);

    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'person.example.com');
    await user.type(screen.getByLabelText('Password'), PASSWORD);
    await user.click(screen.getByTestId('submit-button'));

    expect(await shownError()).toBe('Please enter a valid email address');
    expect(actions.signIn).not.toHaveBeenCalled();
    const submit = screen.getByTestId('submit-button');
    expect(submit).toHaveTextContent('Sign in');
    expect(submit).toBeEnabled();
  });

  it('tells an unconfirmed address to confirm its email', async () => {
    const user = userEvent.setup();
    actions.signIn.mockResolvedValue({
      user: null,
      session: null,
      error: { message: 'Email not confirmed' },
    });
    render(<LoginScreen />);

    await submitCredentials(user);

    expect(await shownError()).toBe('Please confirm your email before signing in.');
  });

  it("shows the sign-in service's own message for any other failure", async () => {
    const user = userEvent.setup();
    actions.signIn.mockResolvedValue({
      user: null,
      session: null,
      error: { message: 'Request rate limit reached' },
    });
    render(<LoginScreen />);

    await submitCredentials(user);

    expect(await shownError()).toBe('Request rate limit reached');
  });

  it('shows the unexpected-error message and frees Sign in when sign-in throws', async () => {
    // The real `signIn` returns every failure as `error`; a rejection is the
    // screen's own guard, driven at the boundary the screen calls.
    const failure = new TypeError('Failed to fetch');
    actions.signIn.mockRejectedValue(failure);
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<LoginScreen />);

    await submitCredentials(user);

    expect(await shownError()).toBe('An unexpected error occurred. Please try again.');
    expect(errorLog).toHaveBeenCalledWith('[LoginScreen] Unexpected error:', failure);
    const submit = screen.getByTestId('submit-button');
    expect(submit).toHaveTextContent('Sign in');
    expect(submit).toBeEnabled();
  });

  it('says the Google sign-in could not start and frees the Google button', async () => {
    // On the website the real `signInWithGoogle` hands back whatever starting
    // the redirect threw: an error with no `native_auth_unavailable` code.
    actions.signInWithGoogle.mockResolvedValue(new Error('The quota has been exceeded.'));
    const user = userEvent.setup();
    render(<LoginScreen />);

    await user.click(screen.getByTestId('google-signin-button'));

    expect(await shownError()).toBe('Failed to initiate Google sign-in. Please try again.');
    const google = screen.getByTestId('google-signin-button');
    expect(google).toHaveTextContent('Continue with Google');
    expect(google).toBeEnabled();
  });
});
