import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  Copy,
  ExternalLink,
  Share2,
  Download,
  Loader2,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import {
  getPublicProfileUrl,
  sanitizeUsername,
  validateImageFile,
} from '@/lib/utils';
import { ProfilePreviewCard } from '@/components/ProfilePreviewCard';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';

export function ProfileCustomisationPage() {
  const { user, profile, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const qrWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name || '');
    setUsername(profile.username || '');
    setBio(profile.bio || '');
    setAvatarUrl(profile.avatar_url || '');
    setInstagramUrl(profile.instagram_url || '');
    setLinkedinUrl(profile.linkedin_url || '');
    setWebsiteUrl(profile.website_url || '');
  }, [profile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !supabase || !user) return;
    const err = validateImageFile(file, 5);
    if (err) {
      toast.error(err);
      return;
    }

    setUploading(true);
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('avatars').upload(path, file, {
      upsert: true,
    });
    setUploading(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    const { data } = supabase.storage.from('avatars').getPublicUrl(path);
    setAvatarUrl(data.publicUrl);
    toast.success('Photo uploaded — click Save Profile to publish.');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !user || !profile) return;

    const cleanUsername = sanitizeUsername(username);
    if (cleanUsername.length < 3) {
      toast.error('Username must be at least 3 characters.');
      return;
    }

    setSaving(true);
    if (cleanUsername !== profile.username.toLowerCase()) {
      const { data: existing } = await supabase
        .from('profiles')
        .select('id')
        .ilike('username', cleanUsername)
        .neq('id', profile.id)
        .maybeSingle();

      if (existing) {
        setSaving(false);
        toast.error('That username is already taken.');
        return;
      }
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim() || profile.display_name,
        username: cleanUsername,
        bio: bio.trim(),
        avatar_url: avatarUrl.trim(),
        instagram_url: instagramUrl.trim(),
        linkedin_url: linkedinUrl.trim(),
        website_url: websiteUrl.trim(),
      })
      .eq('id', profile.id)
      .eq('user_id', user.id);

    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }

    await refreshProfile();
    toast.success('Profile updated.');
  };

  const publicUrl = getPublicProfileUrl(username || profile?.username || 'you');

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(publicUrl);
    toast.success('Profile URL copied!');
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${displayName} on Reverie`,
          text: bio || 'Read my thoughts on Reverie.',
          url: publicUrl,
        });
        return;
      } catch {
        // fallback
      }
    }
    handleCopyUrl();
  };

  const handleDownloadQr = () => {
    const svg = qrWrapperRef.current?.querySelector('svg');
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reverie-${username || 'profile'}-qr.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-4xl font-semibold tracking-tight">Profile Customisation</h1>
        <p className="mt-1 text-sm text-stone-500">
          Shape how visitors see you when they tap the link in your Instagram bio.
        </p>
      </div>

      <div className="grid gap-8 xl:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-3xl border border-stone-200/80 bg-white p-6 sm:p-7 xl:col-span-7"
        >
          {/* Circular Photo Upload */}
          <div className="flex items-center gap-5">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-stone-200 bg-stone-100">
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-serif text-2xl font-semibold text-stone-400">
                  {displayName?.[0]?.toUpperCase() || 'R'}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100">
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Camera className="h-3.5 w-3.5" />
                )}
                <span>{uploading ? 'Uploading...' : 'Change circular photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-stone-500">JPG, PNG, or WebP up to 5 MB.</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-700">Display Name</label>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your full name"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-700">Username</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-stone-400">
                  @
                </span>
                <Input
                  className="pl-8"
                  value={username}
                  onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-700">Short Biography</label>
            <Textarea
              rows={3}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A sentence or two about who you are and what you write here..."
            />
            <p className="mt-1 text-right text-[11px] text-stone-400">{bio.length}/240</p>
          </div>

          <div className="space-y-3 border-t border-stone-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
              Optional Links
            </p>
            <div>
              <label className="mb-1 block text-xs text-stone-600">Instagram URL</label>
              <Input
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://instagram.com/yourhandle"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-stone-600">LinkedIn URL</label>
              <Input
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/yourprofile"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-stone-600">Personal Website</label>
              <Input
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://yourdomain.com"
              />
            </div>
          </div>

          <div className="flex items-center justify-end pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Profile
            </Button>
          </div>
        </form>

        {/* Live Preview + Share & QR */}
        <div className="space-y-6 xl:col-span-5">
          <ProfilePreviewCard
            displayName={displayName}
            username={username}
            bio={bio}
            avatarUrl={avatarUrl}
            themeId={profile?.theme || 'vanilla-dreams'}
            instagramUrl={instagramUrl}
            linkedinUrl={linkedinUrl}
            websiteUrl={websiteUrl}
            compact
          />

          <div className="rounded-3xl border border-stone-200/80 bg-white p-6">
            <h3 className="font-serif text-xl font-semibold">Share Your Reverie</h3>
            <p className="mt-1 break-all font-mono text-xs text-stone-500">{publicUrl}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={handleCopyUrl}>
                <Copy className="h-3.5 w-3.5" /> Copy URL
              </Button>
              <Button size="sm" variant="outline" onClick={handleShare}>
                <Share2 className="h-3.5 w-3.5" /> Share
              </Button>
              <Link to={`/@${profile?.username || username}`} target="_blank">
                <Button size="sm" variant="secondary">
                  <ExternalLink className="h-3.5 w-3.5" /> Preview Live
                </Button>
              </Link>
            </div>

            <div className="mt-6 flex items-center gap-5 border-t border-stone-100 pt-5">
              <div
                ref={qrWrapperRef}
                className="rounded-2xl border border-stone-200 bg-white p-3"
              >
                <QRCodeSVG value={publicUrl} size={92} level="M" />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-stone-900">Profile QR Code</p>
                <p className="text-xs text-stone-500">
                  Add to Instagram Stories, posters, or business cards.
                </p>
                <Button size="sm" variant="ghost" onClick={handleDownloadQr}>
                  <Download className="h-3.5 w-3.5" /> Download SVG
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
