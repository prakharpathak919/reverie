import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Shield, Trash2, KeyRound, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

export function SettingsPage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();

  const [newEmail, setNewEmail] = useState(user?.email || '');
  const [newPassword, setNewPassword] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const togglePrivacy = async (field: 'is_public' | 'allow_anonymous_messages') => {
    if (!supabase || !profile) return;
    const nextValue = !profile[field];
    const { error } = await supabase
      .from('profiles')
      .update({ [field]: nextValue })
      .eq('id', profile.id);

    if (error) {
      toast.error(error.message);
      return;
    }
    await refreshProfile();
    toast.success('Privacy preference saved.');
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !newEmail.trim()) return;
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
    setSavingEmail(false);
    if (error) toast.error(error.message);
    else toast.success('Confirmation link sent to your new email address.');
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    setSavingPass(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPass(false);
    if (error) toast.error(error.message);
    else {
      setNewPassword('');
      toast.success('Password updated.');
    }
  };

  const handleExportWriting = async () => {
    if (!supabase || !user || !profile) return;
    setExporting(true);
    const { data, error } = await supabase
      .from('articles')
      .select('title, slug, excerpt, content, category, tags, status, published_at, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setExporting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    const exportPayload = {
      exported_at: new Date().toISOString(),
      author: {
        display_name: profile.display_name,
        username: profile.username,
        bio: profile.bio,
      },
      articles: data || [],
    };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reverie-${profile.username}-export.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Your archive was downloaded.');
  };

  const handleDeleteAccount = async () => {
    if (!supabase) return;
    setDeletingAccount(true);
    const { error } = await supabase.rpc('delete_own_account');
    setDeletingAccount(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    await signOut();
    toast.success('Your account and writing have been permanently deleted.');
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-serif text-4xl font-semibold tracking-tight">Privacy & Settings</h1>
        <p className="mt-1 text-sm text-stone-500">
          Control who can see your space, manage credentials, or export your archive.
        </p>
      </div>

      {/* Privacy Toggles */}
      <section className="space-y-4 rounded-3xl border border-stone-200/80 bg-white p-6">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-stone-700" />
          <h2 className="font-serif text-2xl font-semibold">Profile Privacy</h2>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-stone-100 pt-4">
          <div>
            <p className="text-sm font-medium text-stone-900">Public Profile</p>
            <p className="text-xs text-stone-500">
              When turned off, your /@{profile?.username} link becomes invisible to visitors.
            </p>
          </div>
          <Button
            size="sm"
            variant={profile?.is_public ? 'primary' : 'outline'}
            onClick={() => togglePrivacy('is_public')}
          >
            {profile?.is_public ? 'Public' : 'Private'}
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-stone-100 pt-4">
          <div>
            <p className="text-sm font-medium text-stone-900">Anonymous Notes</p>
            <p className="text-xs text-stone-500">
              Allow visitors to leave anonymous notes on your public profile.
            </p>
          </div>
          <Button
            size="sm"
            variant={profile?.allow_anonymous_messages ? 'primary' : 'outline'}
            onClick={() => togglePrivacy('allow_anonymous_messages')}
          >
            {profile?.allow_anonymous_messages ? 'Enabled' : 'Disabled'}
          </Button>
        </div>
      </section>

      {/* Email & Password */}
      <section className="grid gap-6 rounded-3xl border border-stone-200/80 bg-white p-6 sm:grid-cols-2">
        <form onSubmit={handleUpdateEmail} className="space-y-3">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-stone-700" />
            <h3 className="font-serif text-xl font-semibold">Update Email</h3>
          </div>
          <Input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            required
          />
          <Button type="submit" size="sm" variant="secondary" disabled={savingEmail}>
            {savingEmail ? 'Sending...' : 'Update Email'}
          </Button>
        </form>

        <form onSubmit={handleUpdatePassword} className="space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-stone-700" />
            <h3 className="font-serif text-xl font-semibold">Change Password</h3>
          </div>
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (8+ chars)"
            required
          />
          <Button type="submit" size="sm" variant="secondary" disabled={savingPass}>
            {savingPass ? 'Updating...' : 'Update Password'}
          </Button>
        </form>
      </section>

      {/* Data Export */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-stone-200/80 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-serif text-2xl font-semibold">Export Your Writing</h2>
          <p className="mt-1 text-xs text-stone-500">
            Download a portable JSON copy of all your published thoughts and drafts anytime.
          </p>
        </div>
        <Button variant="outline" onClick={handleExportWriting} disabled={exporting}>
          <Download className="h-4 w-4" />
          {exporting ? 'Exporting...' : 'Export JSON'}
        </Button>
      </section>

      {/* Danger Zone */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-rose-200 bg-rose-50/40 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-rose-900">Delete Account</h2>
          <p className="mt-1 text-xs text-rose-700">
            Permanently remove your account, profile, thoughts, reactions, and messages.
          </p>
        </div>
        <Button variant="danger" onClick={() => setDeleteDialogOpen(true)}>
          <Trash2 className="h-4 w-4" /> Delete Account
        </Button>
      </section>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Permanently delete your Reverie?"
        description="This action cannot be undone. Your username, all published thoughts, drafts, and anonymous notes will be deleted immediately."
        confirmLabel="Yes, delete everything"
        destructive
        loading={deletingAccount}
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
