import { AlertCircle } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export function SetupNoticeBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900">
      <div className="mx-auto flex max-w-5xl items-center justify-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
        <span>
          <strong>Supabase not connected yet.</strong> Add{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">VITE_SUPABASE_URL</code> and{' '}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">VITE_SUPABASE_ANON_KEY</code>{' '}
          in <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">.env</code> (or Coolify Build Variables) to enable live authentication and publishing.
        </span>
      </div>
    </div>
  );
}
