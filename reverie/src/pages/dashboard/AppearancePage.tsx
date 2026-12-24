import { useEffect, useState } from 'react';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { THEME_LIST } from '@/lib/themes';
import type { ThemeId } from '@/types/database';
import { ProfilePreviewCard } from '@/components/ProfilePreviewCard';
import { Button } from '@/components/ui/Button';

export function AppearancePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [selected, setSelected] = useState<ThemeId>('vanilla-dreams');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile?.theme) setSelected(profile.theme);
  }, [profile?.theme]);

  const handleSaveTheme = async () => {
    if (!supabase || !user || !profile) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ theme: selected })
      .eq('id', profile.id)
      .eq('user_id', user.id);
    setSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    await refreshProfile();
    toast.success('Theme updated on your public profile!');
  };

  const hasChanges = profile && selected !== profile.theme;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-serif text-4xl font-semibold tracking-tight">Appearance</h1>
          <p className="mt-1 text-sm text-stone-500">
            Preview all seven curated aesthetic themes before publishing to your public profile.
          </p>
        </div>

        <Button onClick={handleSaveTheme} disabled={saving || !hasChanges}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {hasChanges ? 'Save Selected Theme' : 'Theme Active'}
        </Button>
      </div>

      <div className="grid gap-8 xl:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-2 xl:col-span-7">
          {THEME_LIST.map((theme) => {
            const isSelected = selected === theme.id;
            const isSaved = profile?.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setSelected(theme.id)}
                className={`relative rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                  isSelected ? 'ring-2 ring-stone-900 ring-offset-2' : ''
                } ${theme.textureClass || ''}`}
                style={{
                  backgroundColor: theme.bg,
                  color: theme.text,
                  borderColor: theme.border,
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {theme.swatch.map((hex, i) => (
                      <span
                        key={i}
                        className="h-4 w-4 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  {isSelected && (
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full"
                      style={{ backgroundColor: theme.accent, color: theme.accentText }}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                <h3 className="mt-4 font-serif text-2xl font-semibold">{theme.name}</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.muted }}>
                  {theme.subtitle}
                </p>
                <div className="mt-4 flex items-center justify-between text-[11px]">
                  <span className="italic opacity-80">{theme.mood}</span>
                  {isSaved && (
                    <span
                      className="rounded-full px-2 py-0.5 font-medium"
                      style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                    >
                      Current
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Profile Preview */}
        <div className="xl:col-span-5">
          <div className="sticky top-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-stone-400">
              Live Profile Preview
            </p>
            <ProfilePreviewCard
              displayName={profile?.display_name || 'Your Name'}
              username={profile?.username || 'username'}
              bio={profile?.bio || 'Your short personal biography appears right here.'}
              avatarUrl={profile?.avatar_url}
              themeId={selected}
              instagramUrl={profile?.instagram_url}
              linkedinUrl={profile?.linkedin_url}
              websiteUrl={profile?.website_url}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
