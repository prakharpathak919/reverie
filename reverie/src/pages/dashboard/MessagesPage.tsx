import { useEffect, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { Check, X, Trash2, MessageCircleOff } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { AnonymousMessage, MessageStatus } from '@/types/database';
import { Button } from '@/components/ui/Button';

export function MessagesPage() {
  const { profile, refreshProfile } = useAuth();
  const [messages, setMessages] = useState<AnonymousMessage[]>([]);
  const [filter, setFilter] = useState<'all' | MessageStatus>('all');
  const [loading, setLoading] = useState(true);

  const loadMessages = useCallback(async () => {
    if (!supabase || !profile) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('messages')
      .select('id, profile_id, nickname, message, status, created_at')
      .eq('profile_id', profile.id)
      .order('created_at', { ascending: false });

    if (error) toast.error(error.message);
    else setMessages((data || []) as AnonymousMessage[]);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const updateStatus = async (id: string, status: MessageStatus) => {
    if (!supabase) return;
    const { error } = await supabase.from('messages').update({ status }).eq('id', id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(status === 'approved' ? 'Approved & shown on your profile.' : 'Message rejected.');
    loadMessages();
  };

  const handleDelete = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('messages').delete().eq('id', id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Message deleted.');
    loadMessages();
  };

  const toggleAnonymousEnabled = async () => {
    if (!supabase || !profile) return;
    const next = !profile.allow_anonymous_messages;
    const { error } = await supabase
      .from('profiles')
      .update({ allow_anonymous_messages: next })
      .eq('id', profile.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refreshProfile();
    toast.success(next ? 'Anonymous notes enabled.' : 'Anonymous notes paused.');
  };

  const filtered = filter === 'all' ? messages : messages.filter((m) => m.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-4xl font-semibold tracking-tight">Anonymous Notes</h1>
          <p className="mt-1 text-sm text-stone-500">
            Review notes left on your profile. Only approved notes are shown publicly.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={toggleAnonymousEnabled}>
          {profile?.allow_anonymous_messages ? 'Disable Submissions' : 'Enable Submissions'}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium capitalize transition-colors ${
              filter === tab
                ? 'bg-stone-900 text-white'
                : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100'
            }`}
          >
            {tab} ({tab === 'all' ? messages.length : messages.filter((m) => m.status === tab).length})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500">Loading messages...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-14 text-center">
          <MessageCircleOff className="mx-auto h-7 w-7 text-stone-400" />
          <p className="mt-3 font-serif text-2xl text-stone-700">No notes here yet.</p>
          <p className="mt-1 text-sm text-stone-500">
            When visitors leave a little note on your profile, it will arrive here for review.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((msg) => (
            <div
              key={msg.id}
              className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-stone-900">{msg.nickname || 'Anonymous'}</span>
                  <span>·</span>
                  <span>{format(new Date(msg.created_at), 'MMM d, yyyy · h:mm a')}</span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-medium capitalize ${
                    msg.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-700'
                      : msg.status === 'rejected'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {msg.status}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-stone-800">{msg.message}</p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {msg.status !== 'approved' && (
                  <Button size="sm" variant="secondary" onClick={() => updateStatus(msg.id, 'approved')}>
                    <Check className="h-3.5 w-3.5 text-emerald-700" /> Approve
                  </Button>
                )}
                {msg.status !== 'rejected' && (
                  <Button size="sm" variant="ghost" onClick={() => updateStatus(msg.id, 'rejected')}>
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => handleDelete(msg.id)}>
                  <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
