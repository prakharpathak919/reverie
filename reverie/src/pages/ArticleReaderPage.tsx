import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowLeft,
  Share2,
  Feather,
  Lock,
  ArrowUpRight,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { getTheme } from '@/lib/themes';
import {
  getInitials,
  getOrCreateSessionId,
  getOrCreateVisitorId,
  getReadingTime,
  sanitizeHtml,
} from '@/lib/utils';
import {
  REACTION_META,
  type Article,
  type Profile,
  type ReactionType,
} from '@/types/database';

export function ArticleReaderPage() {
  const { handle, slug } = useParams<{ handle: string; slug: string }>();
  const { user } = useAuth();
  const cleanUsername = (handle || '').replace(/^@/, '').toLowerCase();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [article, setArticle] = useState<Article | null>(null);
  const [related, setRelated] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Reading progress
  const [progress, setProgress] = useState(0);

  // Reactions state
  const [counts, setCounts] = useState<Record<ReactionType, number>>({
    love: 0,
    inspired: 0,
    relatable: 0,
    thoughtful: 0,
  });
  const [myReactions, setMyReactions] = useState<Set<ReactionType>>(new Set());

  // Password gate for optional password-protected articles
  const [unlocked, setUnlocked] = useState(true);
  const [passphrase, setPassphrase] = useState('');
  const [verifyingPass, setVerifyingPass] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setProgress(100);
      } else {
        setProgress(Math.min(100, Math.round((scrollTop / docHeight) * 100)));
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadArticle() {
      if (!supabase || !cleanUsername || !slug) {
        setLoading(false);
        setNotFound(true);
        return;
      }
      setLoading(true);
      setNotFound(false);

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', cleanUsername)
        .maybeSingle();

      if (!active || !profileData) {
        if (active) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      const authorProfile = profileData as Profile;
      setProfile(authorProfile);

      const { data: articleData } = await supabase
        .from('articles')
        .select('*')
        .eq('user_id', authorProfile.user_id)
        .eq('slug', slug)
        .maybeSingle();

      if (!active || !articleData) {
        if (active) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      const loadedArticle = articleData as Article;
      setArticle(loadedArticle);
      document.title = `${loadedArticle.title} — ${authorProfile.display_name} · Reverie`;

      const isOwner = user?.id === authorProfile.user_id;
      setUnlocked(loadedArticle.visibility !== 'password' || isOwner);

      // Load reactions
      const visitorId = getOrCreateVisitorId();
      const { data: reactionsData } = await supabase
        .from('reactions')
        .select('reaction_type, visitor_identifier')
        .eq('article_id', loadedArticle.id);

      if (active && reactionsData) {
        const nextCounts: Record<ReactionType, number> = {
          love: 0,
          inspired: 0,
          relatable: 0,
          thoughtful: 0,
        };
        const mine = new Set<ReactionType>();
        for (const r of reactionsData) {
          const type = r.reaction_type as ReactionType;
          if (type in nextCounts) nextCounts[type] += 1;
          if (r.visitor_identifier === visitorId) mine.add(type);
        }
        setCounts(nextCounts);
        setMyReactions(mine);
      }

      // Load related articles by the same author
      const { data: relatedData } = await supabase
        .from('articles')
        .select('*')
        .eq('user_id', authorProfile.user_id)
        .eq('status', 'published')
        .eq('visibility', 'public')
        .neq('id', loadedArticle.id)
        .order('published_at', { ascending: false })
        .limit(3);

      if (active && relatedData) {
        setRelated(relatedData as Article[]);
      }

      // Record anonymous view once per browser session
      const viewKey = `viewed_article_${loadedArticle.id}`;
      if (!sessionStorage.getItem(viewKey) && !isOwner) {
        sessionStorage.setItem(viewKey, '1');
        supabase
          .from('article_views')
          .insert({
            article_id: loadedArticle.id,
            anonymous_session_id: getOrCreateSessionId(),
          })
          .then(() => {});
      }

      if (active) setLoading(false);
    }

    loadArticle();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return () => {
      active = false;
    };
  }, [cleanUsername, slug, user?.id]);

  const handleToggleReaction = async (type: ReactionType) => {
    if (!supabase || !article) return;
    const visitorId = getOrCreateVisitorId();
    const alreadyReacted = myReactions.has(type);

    // Optimistic UI update
    const nextMine = new Set(myReactions);
    const nextCounts = { ...counts };

    if (alreadyReacted) {
      nextMine.delete(type);
      nextCounts[type] = Math.max(0, nextCounts[type] - 1);
      setMyReactions(nextMine);
      setCounts(nextCounts);

      await supabase
        .from('reactions')
        .delete()
        .eq('article_id', article.id)
        .eq('reaction_type', type)
        .eq('visitor_identifier', visitorId);
    } else {
      nextMine.add(type);
      nextCounts[type] += 1;
      setMyReactions(nextMine);
      setCounts(nextCounts);

      const { error } = await supabase.from('reactions').insert({
        article_id: article.id,
        reaction_type: type,
        visitor_identifier: visitorId,
      });

      if (error && !error.message.includes('duplicate')) {
        toast.error('Could not save reaction.');
      }
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !article) return;
    setVerifyingPass(true);
    const { data, error } = await supabase.rpc('verify_article_password', {
      p_article_id: article.id,
      p_plain_password: passphrase,
    });
    setVerifyingPass(false);
    if (error || !data) {
      toast.error('Incorrect passphrase.');
      return;
    }
    setUnlocked(true);
    toast.success('Unlocked.');
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share && article) {
      try {
        await navigator.share({ title: article.title, text: article.excerpt || '', url });
        return;
      } catch {
        // clipboard fallback
      }
    }
    await navigator.clipboard.writeText(url);
    toast.success('Article link copied.');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] px-5 py-16">
        <div className="mx-auto max-w-2xl animate-pulse space-y-5">
          <div className="h-4 w-28 rounded bg-stone-200" />
          <div className="h-12 w-3/4 rounded-lg bg-stone-200" />
          <div className="h-4 w-1/2 rounded bg-stone-200" />
          <div className="mt-8 space-y-3">
            <div className="h-4 rounded bg-stone-200" />
            <div className="h-4 rounded bg-stone-200" />
            <div className="h-4 w-5/6 rounded bg-stone-200" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !profile || !article) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-5 text-center">
        <h1 className="font-serif text-4xl font-semibold">Thought not found</h1>
        <p className="mt-2 text-sm text-stone-600">
          This piece may have been hidden, moved, or removed by its author.
        </p>
        <Link
          to={cleanUsername ? `/@${cleanUsername}` : '/'}
          className="mt-6 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-white"
        >
          Back to profile
        </Link>
      </div>
    );
  }

  const theme = getTheme(profile.theme);
  const displayDate = article.published_at || article.created_at;
  const readTime = getReadingTime(article.content);
  const safeHtml = sanitizeHtml(article.content);

  return (
    <div
      className={`min-h-screen ${theme.textureClass || ''}`}
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* Reading Progress Bar */}
      <div className="fixed left-0 top-0 z-40 h-0.5 w-full bg-transparent">
        <div
          className="h-full transition-all duration-150"
          style={{ width: `${progress}%`, backgroundColor: theme.accent }}
        />
      </div>

      {/* Top Navigation */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          borderColor: theme.border,
          backgroundColor: `${theme.bg}e6`,
        }}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-3.5">
          <Link
            to={`/@${profile.username}`}
            className="inline-flex items-center gap-2 text-xs font-medium opacity-80 transition-opacity hover:opacity-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to {profile.display_name}</span>
          </Link>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-opacity hover:opacity-80"
            style={{ borderColor: theme.border, backgroundColor: theme.surface }}
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
        </div>
      </header>

      <article className="mx-auto max-w-2xl px-5 pb-24 pt-12">
        {/* Category & Meta */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className="rounded-full px-3 py-1 font-medium"
            style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
          >
            {article.category}
          </span>
          <span style={{ color: theme.muted }}>
            {format(new Date(displayDate), 'MMMM d, yyyy')}
          </span>
          <span className="inline-flex items-center gap-1" style={{ color: theme.muted }}>
            <Clock className="h-3.5 w-3.5" /> {readTime} min read
          </span>
        </div>

        {/* Large Editorial Title */}
        <h1 className="mt-5 font-serif text-4xl font-bold leading-[1.12] tracking-tight sm:text-5xl">
          {article.title}
        </h1>

        {article.excerpt && (
          <p
            className="mt-4 font-editorial text-lg leading-relaxed sm:text-xl"
            style={{ color: theme.muted }}
          >
            {article.excerpt}
          </p>
        )}

        {/* Author strip */}
        <Link
          to={`/@${profile.username}`}
          className="mt-7 flex items-center gap-3 border-y py-4"
          style={{ borderColor: theme.border }}
        >
          <div
            className="h-11 w-11 overflow-hidden rounded-full border"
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
                className="flex h-full w-full items-center justify-center font-serif text-base font-semibold"
                style={{ color: theme.accent }}
              >
                {getInitials(profile.display_name)}
              </div>
            )}
          </div>
          <div>
            <p className="font-serif text-lg font-semibold leading-tight">
              {profile.display_name}
            </p>
            <p className="text-xs" style={{ color: theme.muted }}>
              @{profile.username}
            </p>
          </div>
        </Link>

        {/* Optional Cover Image */}
        {article.cover_image && unlocked && (
          <div className="mt-8 overflow-hidden rounded-2xl border" style={{ borderColor: theme.border }}>
            <img
              src={article.cover_image}
              alt={article.title}
              className="max-h-[440px] w-full object-cover"
            />
          </div>
        )}

        {/* Body Content or Password Gate */}
        {!unlocked ? (
          <div
            className="mt-10 rounded-3xl border p-8 text-center"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <Lock className="mx-auto h-7 w-7 opacity-70" />
            <h2 className="mt-4 font-serif text-2xl font-semibold">Protected Thought</h2>
            <p className="mt-2 text-sm" style={{ color: theme.muted }}>
              Enter the passphrase shared by {profile.display_name} to read this piece.
            </p>
            <form onSubmit={handleUnlock} className="mx-auto mt-5 flex max-w-xs gap-2">
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Passphrase"
                className="flex-1 rounded-xl border px-3.5 py-2 text-sm focus:outline-none"
                style={{
                  backgroundColor: theme.bg,
                  borderColor: theme.border,
                  color: theme.text,
                }}
                required
              />
              <button
                type="submit"
                disabled={verifyingPass}
                className="rounded-xl px-4 py-2 text-sm font-medium"
                style={{ backgroundColor: theme.accent, color: theme.accentText }}
              >
                {verifyingPass ? '...' : 'Unlock'}
              </button>
            </form>
          </div>
        ) : (
          <div
            className={`reverie-prose prose mt-9 max-w-none text-[1.0625rem] ${
              theme.isDark ? 'prose-invert' : 'prose-stone'
            }`}
            style={{ color: theme.text }}
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        )}

        {/* Tags */}
        {unlocked && article.tags && article.tags.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-2">
            {article.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border px-3 py-1 text-xs"
                style={{
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                  color: theme.muted,
                }}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Reactions Section */}
        {unlocked && (
          <section
            className="mt-12 rounded-3xl border p-6 text-center"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <p className="font-serif text-xl font-medium">How did this make you feel?</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {(Object.keys(REACTION_META) as ReactionType[]).map((type) => {
                const meta = REACTION_META[type];
                const active = myReactions.has(type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleToggleReaction(type)}
                    className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-all hover:-translate-y-0.5"
                    style={{
                      borderColor: active ? theme.accent : theme.border,
                      backgroundColor: active ? theme.accent : theme.bg,
                      color: active ? theme.accentText : theme.text,
                    }}
                  >
                    <span className="text-sm">{meta.emoji}</span>
                    <span>{meta.label}</span>
                    <span className="opacity-75">{counts[type]}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Related Articles */}
        {related.length > 0 && (
          <section className="mt-14">
            <h3 className="font-serif text-2xl font-semibold">
              More from {profile.display_name}
            </h3>
            <div className="mt-4 space-y-3">
              {related.map((item) => (
                <Link
                  key={item.id}
                  to={`/@${profile.username}/${item.slug}`}
                  className="flex items-center justify-between gap-4 rounded-2xl border p-4 transition-opacity hover:opacity-85"
                  style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                >
                  <div>
                    <p className="text-[11px]" style={{ color: theme.muted }}>
                      {item.category} · {getReadingTime(item.content)} min read
                    </p>
                    <h4 className="mt-1 font-serif text-xl font-semibold">{item.title}</h4>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 opacity-60" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Create your own Reverie CTA */}
        <footer className="mt-16 text-center">
          <Link
            to="/auth?mode=register"
            className="inline-flex items-center gap-2 rounded-full border px-5 py-2 text-xs font-medium transition-opacity hover:opacity-80"
            style={{ borderColor: theme.border, backgroundColor: theme.surface }}
          >
            <Feather className="h-3.5 w-3.5" />
            Create your own Reverie
          </Link>
        </footer>
      </article>
    </div>
  );
}
