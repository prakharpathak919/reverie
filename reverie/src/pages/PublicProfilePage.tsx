import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Instagram,
  Linkedin,
  Globe,
  ArrowUpRight,
  Feather,
  Send,
  Lock,
  Sparkles,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { getTheme } from '@/lib/themes';
import {
  getInitials,
  getReadingTime,
  getOrCreateSessionId,
  getOrCreateVisitorId,
  normalizeUrl,
  stripHtml,
} from '@/lib/utils';
import type { Profile, Article, AnonymousMessage } from '@/types/database';

export function PublicProfilePage() {
  const { handle } = useParams<{ handle: string }>();
  const { user } = useAuth();
  const cleanUsername = (handle || '').replace(/^@/, '').toLowerCase();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [approvedNotes, setApprovedNotes] = useState<AnonymousMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Anonymous note form state
  const [noteText, setNoteText] = useState('');
  const [nickname, setNickname] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const [noteSent, setNoteSent] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('All');

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!supabase || !cleanUsername) {
        setLoading(false);
        setNotFound(true);
        return;
      }

      setLoading(true);
      setNotFound(false);

      const { data: profileData, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', cleanUsername)
        .maybeSingle();

      if (!active) return;

      if (error || !profileData) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      const loadedProfile = profileData as Profile;
      setProfile(loadedProfile);
      document.title = `${loadedProfile.display_name} (@${loadedProfile.username}) — Reverie`;

      // Load publicly visible published (or past-scheduled) articles
      const nowIso = new Date().toISOString();
      const { data: articlesData } = await supabase
        .from('articles')
        .select('*')
        .eq('user_id', loadedProfile.user_id)
        .in('visibility', ['public', 'password'])
        .or(`status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${nowIso})`)
        .order('published_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (active && articlesData) {
        setArticles(articlesData as Article[]);
      }

      // Load approved notes if anonymous notes are enabled
      if (loadedProfile.allow_anonymous_messages) {
        const { data: notesData } = await supabase
          .from('messages')
          .select('id, profile_id, nickname, message, status, created_at')
          .eq('profile_id', loadedProfile.id)
          .eq('status', 'approved')
          .order('created_at', { ascending: false })
          .limit(6);

        if (active && notesData) {
          setApprovedNotes(notesData as AnonymousMessage[]);
        }
      }

      // Log anonymous profile view once per session
      const viewKey = `viewed_profile_${loadedProfile.id}`;
      if (!sessionStorage.getItem(viewKey) && loadedProfile.user_id !== user?.id) {
        sessionStorage.setItem(viewKey, '1');
        supabase
          .from('profile_views')
          .insert({
            profile_id: loadedProfile.id,
            anonymous_session_id: getOrCreateSessionId(),
          })
          .then(() => {});
      }

      if (active) setLoading(false);
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, [cleanUsername, user?.id]);

  const handleShareProfile = async () => {
    const url = window.location.href;
    if (navigator.share && profile) {
      try {
        await navigator.share({
          title: `${profile.display_name} on Reverie`,
          text: profile.bio || `Read ${profile.display_name}'s thoughts on Reverie.`,
          url,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(url);
    toast.success('Profile link copied.');
  };

  const handleSendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;
    if (honeypot.trim()) return; // bot trap
    const cleanMsg = noteText.trim();
    if (cleanMsg.length < 2) {
      toast.error('Write a short note first.');
      return;
    }
    if (cleanMsg.length > 1000) {
      toast.error('Keep your note under 1000 characters.');
      return;
    }

    setSendingNote(true);
    const { error } = await supabase.from('messages').insert({
      profile_id: profile.id,
      nickname: nickname.trim() || 'Anonymous',
      message: cleanMsg,
      status: 'pending',
      visitor_fingerprint: getOrCreateVisitorId(),
    });
    setSendingNote(false);

    if (error) {
      toast.error(error.message || 'Could not send note right now.');
      return;
    }

    setNoteText('');
    setNickname('');
    setNoteSent(true);
    toast.success('Your note was quietly delivered.');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] px-5 py-16">
        <div className="mx-auto max-w-2xl animate-pulse space-y-6 text-center">
          <div className="mx-auto h-28 w-28 rounded-full bg-stone-200/80" />
          <div className="mx-auto h-8 w-52 rounded-lg bg-stone-200/80" />
          <div className="mx-auto h-4 w-72 rounded bg-stone-200/70" />
          <div className="mt-10 space-y-4">
            <div className="h-32 rounded-2xl bg-stone-200/60" />
            <div className="h-32 rounded-2xl bg-stone-200/60" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-5 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-900 text-stone-50">
          <Feather className="h-5 w-5" />
        </span>
        <h1 className="mt-6 font-serif text-4xl font-semibold text-stone-900">
          This corner hasn&apos;t been claimed yet.
        </h1>
        <p className="mt-3 max-w-md text-sm text-stone-600">
          We couldn&apos;t find a public Reverie for <span className="font-mono">@{cleanUsername}</span>.
          It may be private or waiting for its author.
        </p>
        <div className="mt-8 flex items-center gap-3">
          <Link
            to="/auth?mode=register"
            className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-stone-800"
          >
            Claim /@{cleanUsername}
          </Link>
          <Link
            to="/"
            className="rounded-xl border border-stone-300 px-5 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            Explore Reverie
          </Link>
        </div>
      </div>
    );
  }

  const theme = getTheme(profile.theme);
  const categories = ['All', ...Array.from(new Set(articles.map((a) => a.category)))];
  const visibleArticles =
    activeCategory === 'All'
      ? articles
      : articles.filter((a) => a.category === activeCategory);

  const isOwner = user?.id === profile.user_id;

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${theme.textureClass || ''}`}
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* Top subtle utility bar */}
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium opacity-75 transition-opacity hover:opacity-100"
        >
          <Feather className="h-3.5 w-3.5" />
          <span className="font-serif text-base italic">Reverie</span>
        </Link>

        <div className="flex items-center gap-2">
          {isOwner && (
            <Link
              to="/dashboard"
              className="rounded-full border px-3 py-1 text-xs font-medium transition-opacity hover:opacity-80"
              style={{ borderColor: theme.border, backgroundColor: theme.surface }}
            >
              Edit in Studio
            </Link>
          )}
          <button
            type="button"
            onClick={handleShareProfile}
            className="flex h-8 w-8 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
            style={{ borderColor: theme.border, backgroundColor: theme.surface }}
            aria-label="Share profile"
            title="Share profile"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 pb-20 pt-10">
        {/* Profile Header — Circular Photo + Bold Editorial Name */}
        <section className="flex flex-col items-center text-center animate-fade-up">
          <div
            className="h-28 w-28 overflow-hidden rounded-full border-2 shadow-md sm:h-32 sm:w-32"
            style={{ borderColor: theme.border, backgroundColor: theme.surface }}
          >
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.display_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center font-serif text-4xl font-semibold"
                style={{ color: theme.accent }}
              >
                {getInitials(profile.display_name)}
              </div>
            )}
          </div>

          <h1 className="mt-5 font-serif text-4xl font-bold tracking-tight sm:text-5xl">
            {profile.display_name}
          </h1>

          <p className="mt-1.5 text-sm tracking-wide" style={{ color: theme.muted }}>
            @{profile.username}
          </p>

          {profile.bio && (
            <p
              className="mt-4 max-w-md text-sm leading-relaxed sm:text-base"
              style={{ color: theme.muted }}
            >
              {profile.bio}
            </p>
          )}

          {/* Optional Social Links */}
          {(profile.instagram_url || profile.linkedin_url || profile.website_url) && (
            <div className="mt-5 flex items-center gap-3">
              {profile.instagram_url && (
                <a
                  href={normalizeUrl(profile.instagram_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-10 items-center justify-center rounded-full border transition-transform hover:-translate-y-0.5"
                  style={{ borderColor: theme.border, backgroundColor: theme.surface }}
                  aria-label="Instagram"
                >
                  <Instagram className="h-4 w-4" />
                </a>
              )}
              {profile.linkedin_url && (
                <a
                  href={normalizeUrl(profile.linkedin_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-10 items-center justify-center rounded-full border transition-transform hover:-translate-y-0.5"
                  style={{ borderColor: theme.border, backgroundColor: theme.surface }}
                  aria-label="LinkedIn"
                >
                  <Linkedin className="h-4 w-4" />
                </a>
              )}
              {profile.website_url && (
                <a
                  href={normalizeUrl(profile.website_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-10 items-center justify-center rounded-full border transition-transform hover:-translate-y-0.5"
                  style={{ borderColor: theme.border, backgroundColor: theme.surface }}
                  aria-label="Personal Website"
                >
                  <Globe className="h-4 w-4" />
                </a>
              )}
            </div>
          )}
        </section>

        {/* Subtle Divider */}
        <div
          className="my-10 h-px w-full opacity-75"
          style={{ backgroundColor: theme.border }}
        />

        {/* Category Filter Pills (if more than 1 category) */}
        {categories.length > 2 && (
          <div className="mb-7 flex flex-wrap items-center justify-center gap-2">
            {categories.map((cat) => {
              const selected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className="rounded-full border px-3.5 py-1 text-xs font-medium transition-all"
                  style={{
                    borderColor: selected ? theme.accent : theme.border,
                    backgroundColor: selected ? theme.accent : theme.surface,
                    color: selected ? theme.accentText : theme.muted,
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Published Thoughts Listing */}
        <section aria-label="Published thoughts">
          {visibleArticles.length === 0 ? (
            <div
              className="rounded-3xl border px-6 py-12 text-center"
              style={{ borderColor: theme.border, backgroundColor: theme.surface }}
            >
              <p className="font-serif text-2xl font-medium">Quiet pages, for now.</p>
              <p className="mt-2 text-sm" style={{ color: theme.muted }}>
                {profile.display_name} hasn&apos;t published any thoughts here yet.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleArticles.map((article) => {
                const displayDate = article.published_at || article.created_at;
                const readMinutes = getReadingTime(article.content);
                const snippet =
                  article.excerpt?.trim() || stripHtml(article.content).slice(0, 150);

                return (
                  <Link
                    key={article.id}
                    to={`/@${profile.username}/${article.slug}`}
                    className="group block rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 sm:p-6"
                    style={{
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium"
                        style={{
                          backgroundColor: theme.badgeBg,
                          color: theme.badgeText,
                        }}
                      >
                        {article.visibility === 'password' && <Lock className="h-3 w-3" />}
                        {article.category}
                      </span>
                      <span style={{ color: theme.muted }}>
                        {format(new Date(displayDate), 'MMM d, yyyy')} · {readMinutes} min read
                      </span>
                    </div>

                    <div className="mt-3 flex items-start justify-between gap-4">
                      <h2 className="font-serif text-2xl font-semibold leading-snug tracking-tight sm:text-[1.7rem]">
                        {article.title}
                      </h2>
                      <ArrowUpRight className="mt-1.5 h-5 w-5 shrink-0 opacity-45 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                    </div>

                    {snippet && article.visibility !== 'password' && (
                      <p
                        className="mt-2.5 line-clamp-2 text-sm leading-relaxed"
                        style={{ color: theme.muted }}
                      >
                        {snippet}
                      </p>
                    )}

                    {article.visibility === 'password' && (
                      <p className="mt-2 text-xs italic" style={{ color: theme.muted }}>
                        Protected piece — enter passphrase to read.
                      </p>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Optional Anonymous Messages ("Leave a little note") */}
        {profile.allow_anonymous_messages && (
          <section className="mt-14">
            <div
              className="rounded-3xl border p-6 sm:p-7"
              style={{ backgroundColor: theme.surface, borderColor: theme.border }}
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" style={{ color: theme.accent }} />
                <h3 className="font-serif text-2xl font-semibold">Leave a little note</h3>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed sm:text-sm" style={{ color: theme.muted }}>
                Send an anonymous thought, kind word, or reflection to {profile.display_name}.
                Notes are reviewed before appearing.
              </p>

              {noteSent ? (
                <div
                  className="mt-5 rounded-2xl border p-4 text-sm"
                  style={{ borderColor: theme.border, backgroundColor: theme.bg }}
                >
                  Thank you — your note has been quietly delivered.
                  <button
                    type="button"
                    onClick={() => setNoteSent(false)}
                    className="ml-2 underline underline-offset-4"
                  >
                    Write another
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSendNote} className="mt-5 space-y-3">
                  {/* Honeypot field against automated bots */}
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    className="hidden"
                    aria-hidden="true"
                  />
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Write something you'd like them to read..."
                    className="w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none"
                    style={{
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                      color: theme.text,
                    }}
                  />
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      maxLength={60}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="Optional nickname (or stay anonymous)"
                      className="flex-1 rounded-xl border px-3.5 py-2 text-sm focus:outline-none"
                      style={{
                        backgroundColor: theme.bg,
                        borderColor: theme.border,
                        color: theme.text,
                      }}
                    />
                    <button
                      type="submit"
                      disabled={sendingNote}
                      className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-50"
                      style={{
                        backgroundColor: theme.accent,
                        color: theme.accentText,
                      }}
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sendingNote ? 'Sending...' : 'Send note'}
                    </button>
                  </div>
                </form>
              )}

              {/* Approved Notes Wall */}
              {approvedNotes.length > 0 && (
                <div className="mt-6 space-y-3 border-t pt-5" style={{ borderColor: theme.border }}>
                  <p className="text-xs font-medium uppercase tracking-widest opacity-60">
                    Shared Notes
                  </p>
                  {approvedNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-2xl border p-4 text-sm"
                      style={{ borderColor: theme.border, backgroundColor: theme.bg }}
                    >
                      <p className="leading-relaxed">&ldquo;{note.message}&rdquo;</p>
                      <p className="mt-2 text-xs" style={{ color: theme.muted }}>
                        — {note.nickname || 'Anonymous'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Clear "Make one for yourself / Create your own Reverie" Footer CTA */}
        <footer className="mt-16 text-center">
          <div
            className="mx-auto mb-8 h-px w-24 opacity-60"
            style={{ backgroundColor: theme.border }}
          />
          <p className="font-serif text-xl italic">Want your own quiet space on the internet?</p>
          <div className="mt-4">
            <Link
              to="/auth?mode=register"
              className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold tracking-wide transition-transform hover:-translate-y-0.5"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentText,
              }}
            >
              <Feather className="h-3.5 w-3.5" />
              Create your own Reverie
            </Link>
          </div>
          <p className="mt-6 text-[11px]" style={{ color: theme.muted }}>
            Reverie · Your personal portfolio of thoughts
          </p>
        </footer>
      </main>
    </div>
  );
}
