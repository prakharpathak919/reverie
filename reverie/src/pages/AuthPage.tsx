import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Feather, ArrowLeft, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { sanitizeUsername } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SetupNoticeBanner } from '@/components/SetupNoticeBanner';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

const registerSchema = z.object({
  fullName: z.string().min(2, 'Enter your full name.').max(60),
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters.')
    .max(30, 'Username must be 30 characters or fewer.')
    .regex(
      /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/,
      'Use lowercase letters, numbers, dots, hyphens, or underscores.'
    ),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters for a secure password.'),
});

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

type AuthMode = 'login' | 'register' | 'forgot';

export function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = (searchParams.get('mode') as AuthMode) || 'register';
  const [mode, setMode] = useState<AuthMode>(
    ['login', 'register', 'forgot'].includes(initialMode) ? initialMode : 'register'
  );
  const [submitting, setSubmitting] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const registerForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
  });

  const forgotForm = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  });

  const watchedUsername = registerForm.watch('username') || '';

  useEffect(() => {
    if (mode !== 'register' || !supabase) return;
    const clean = sanitizeUsername(watchedUsername);
    if (clean.length < 3) {
      setUsernameStatus('idle');
      return;
    }

    const timer = setTimeout(async () => {
      setUsernameStatus('checking');
      if (!supabase) return;
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .ilike('username', clean)
        .maybeSingle();
      setUsernameStatus(data ? 'taken' : 'available');
    }, 350);

    return () => clearTimeout(timer);
  }, [watchedUsername, mode]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setSearchParams({ mode: next });
  };

  const handleLogin = async (values: z.infer<typeof loginSchema>) => {
    if (!supabase) {
      toast.error('Supabase is not configured. Check your .env file.');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email.trim(),
      password: values.password,
    });
    setSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Welcome back to Reverie.');
    navigate('/dashboard');
  };

  const handleRegister = async (values: z.infer<typeof registerSchema>) => {
    if (!supabase) {
      toast.error('Supabase is not configured. Check your .env file.');
      return;
    }
    const cleanUsername = sanitizeUsername(values.username);
    if (usernameStatus === 'taken') {
      toast.error('That username is already taken.');
      return;
    }

    setSubmitting(true);
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .ilike('username', cleanUsername)
      .maybeSingle();

    if (existing) {
      setSubmitting(false);
      setUsernameStatus('taken');
      toast.error('That username is already taken.');
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: values.email.trim(),
      password: values.password,
      options: {
        data: {
          full_name: values.fullName.trim(),
          username: cleanUsername,
        },
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    setSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    if (data.session) {
      toast.success(`Your space /@${cleanUsername} is ready.`);
      navigate('/dashboard');
    } else {
      toast.success('Account created! Check your email to confirm and sign in.');
      switchMode('login');
    }
  };

  const handleForgot = async (values: z.infer<typeof forgotSchema>) => {
    if (!supabase) {
      toast.error('Supabase is not configured.');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.resetPasswordForEmail(values.email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Password reset link sent. Please check your inbox.');
    switchMode('login');
  };

  const handleGoogleAuth = async () => {
    if (!supabase) {
      toast.error('Supabase is not configured.');
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) toast.error(error.message);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      <SetupNoticeBanner />
      <div className="mx-auto flex min-h-[calc(100vh-44px)] max-w-md flex-col justify-center px-5 py-12">
        <Link
          to="/"
          className="mb-8 inline-flex items-center gap-2 text-xs font-medium text-stone-500 hover:text-stone-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Reverie
        </Link>

        <div className="rounded-3xl border border-stone-200/80 bg-white p-7 shadow-sm sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-900 text-stone-50">
              <Feather className="h-4 w-4" />
            </span>
            <div>
              <h1 className="font-serif text-2xl font-semibold leading-none">Reverie</h1>
              <p className="mt-1 text-xs text-stone-500">A little piece of you</p>
            </div>
          </div>

          <h2 className="mt-6 font-serif text-3xl font-semibold tracking-tight">
            {mode === 'login' && 'Welcome back'}
            {mode === 'register' && 'Create your space'}
            {mode === 'forgot' && 'Reset your password'}
          </h2>
          <p className="mt-1.5 text-sm text-stone-500">
            {mode === 'login' && 'Sign in to manage your thoughts and profile.'}
            {mode === 'register' && 'Claim your personal /@username link in seconds.'}
            {mode === 'forgot' && 'We will email you a link to set a new password.'}
          </p>

          {mode !== 'forgot' && (
            <>
              <Button
                variant="outline"
                className="mt-6 w-full"
                onClick={handleGoogleAuth}
                disabled={!isSupabaseConfigured || submitting}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.71 4.31-5.27 4.31-3.17 0-5.76-2.63-5.76-5.89s2.59-5.89 5.76-5.89c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.09 14.69 3.2 12.17 3.2 7.12 3.2 3 7.32 3 12.5s4.12 9.3 9.17 9.3c5.3 0 8.81-3.72 8.81-8.96 0-.6-.06-1.15-.16-1.74z"
                  />
                </svg>
                Continue with Google
              </Button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-stone-200" />
                <span className="text-xs text-stone-400">or with email</span>
                <div className="h-px flex-1 bg-stone-200" />
              </div>
            </>
          )}

          {mode === 'login' && (
            <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-700">Email</label>
                <Input type="email" placeholder="you@example.com" {...loginForm.register('email')} />
                {loginForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{loginForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-stone-700">Password</label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs text-stone-500 underline-offset-4 hover:text-stone-900 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <Input type="password" placeholder="••••••••" {...loginForm.register('password')} />
                {loginForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-rose-600">{loginForm.formState.errors.password.message}</p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={submitting || !isSupabaseConfigured}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign in
              </Button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={registerForm.handleSubmit(handleRegister)} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-700">Full name</label>
                <Input placeholder="Prakhar Pathak" {...registerForm.register('fullName')} />
                {registerForm.formState.errors.fullName && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-700">
                  Unique username
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-stone-400">
                    @
                  </span>
                  <Input
                    className="pl-8 pr-9"
                    placeholder="prakhar"
                    {...registerForm.register('username', {
                      onChange: (e) => {
                        e.target.value = sanitizeUsername(e.target.value);
                      },
                    })}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    {usernameStatus === 'checking' && (
                      <Loader2 className="h-4 w-4 animate-spin text-stone-400" />
                    )}
                    {usernameStatus === 'available' && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    )}
                    {usernameStatus === 'taken' && <XCircle className="h-4 w-4 text-rose-600" />}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-stone-500">
                  Your link will be{' '}
                  <span className="font-mono text-stone-700">
                    {window.location.host}/@{sanitizeUsername(watchedUsername) || 'username'}
                  </span>
                </p>
                {registerForm.formState.errors.username && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.username.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-700">Email</label>
                <Input type="email" placeholder="you@example.com" {...registerForm.register('email')} />
                {registerForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-700">Password</label>
                <Input
                  type="password"
                  placeholder="At least 8 characters"
                  {...registerForm.register('password')}
                />
                {registerForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-rose-600">
                    {registerForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={submitting || !isSupabaseConfigured}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Your Reverie
              </Button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={forgotForm.handleSubmit(handleForgot)} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-stone-700">Email</label>
                <Input type="email" placeholder="you@example.com" {...forgotForm.register('email')} />
                {forgotForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {forgotForm.formState.errors.email.message}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={submitting || !isSupabaseConfigured}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Send reset link
              </Button>
            </form>
          )}

          <div className="mt-6 text-center text-xs text-stone-500">
            {mode === 'login' ? (
              <>
                New to Reverie?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-stone-900 underline-offset-4 hover:underline"
                >
                  Create your own
                </button>
              </>
            ) : (
              <>
                Already have a Reverie?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-stone-900 underline-offset-4 hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
