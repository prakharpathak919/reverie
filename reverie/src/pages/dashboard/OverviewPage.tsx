import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  PenLine,
  Eye,
  BookOpen,
  Heart,
  Users,
  ArrowUpRight,
  Copy,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { getPublicProfileUrl } from '@/lib/utils';
import type { Article } from '@/types/database';
import { Button } from '@/components/ui/Button';

interface OverviewStats {
  publishedCount: number;
  profileVisits: number;
  articleViews: number;
  totalReactions: number;
  mostPopular: { article: Article; views: number } | null;
  recentArticles: Article[];
}

export function OverviewPage() {
  const { user, profile } = useAuth();
  const [stats, setStats] = useState<OverviewStats>({
    publishedCount: 0,
    profileVisits: 0,
    articleViews: 0,
    totalReactions: 0,
    mostPopular: null,
    recentArticles: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadOverview() {
      if (!supabase || !user || !profile) {
        setLoading(false);
        return;
      }

      const { data: articlesData } = await supabase
        .from('articles')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });

      const articles = (articlesData || []) as Article[];
      const articleIds = articles.map((a) => a.id);

      const { count: profileVisits } = await supabase
        .from('profile_views')
        .select('id', { count: 'exact', head: true })
        .eq('profile_id', profile.id);

      let articleViews = 0;
      let totalReactions = 0;
      let mostPopular: { article: Article; views: number } | null = null;

      if (articleIds.length > 0) {
        const [{ data: viewRows }, { count: reactionCount }] = await Promise.all([
          supabase.from('article_views').select('article_id').in('article_id', articleIds),
          supabase
            .from('reactions')
            .select('id', { count: 'exact', head: true })
            .in('article_id', articleIds),
        ]);

        const viewsByArticle: Record<string, number> = {};
        for (const row of viewRows || []) {
          viewsByArticle[row.article_id] = (viewsByArticle[row.article_id] || 0) + 1;
        }

        articleViews = (viewRows || []).length;
        totalReactions = reactionCount || 0;

        let bestArticle: Article | null = null;
        let bestCount = -1;
        for (const art of articles) {
          const count = viewsByArticle[art.id] || 0;
          if (art.status === 'published' && count > bestCount) {
            bestCount = count;
            bestArticle = art;
          }
        }
        if (bestArticle) {
          mostPopular = { article: bestArticle, views: bestCount };
        }
      }

      if (active) {
        setStats({
          publishedCount: articles.filter((a) => a.status === 'published').length,
          profileVisits: profileVisits || 0,
          articleViews,
          totalReactions,
          mostPopular,
          recentArticles: articles.slice(0, 5),
        });
        setLoading(false);
      }
    }

    loadOverview();
    return () => {
      active = false;
    };
  }, [user, profile]);

  const copyBioLink = async () => {
    if (!profile) return;
    await navigator.clipboard.writeText(getPublicProfileUrl(profile.username));
    toast.success('Instagram bio link copied!');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-stone-400">Studio</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold tracking-tight">
            Welcome, {profile?.display_name?.split(' ')[0] || 'Writer'}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Here is how your personal corner of the internet is doing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {profile && (
            <Button variant="outline" size="sm" onClick={copyBioLink}>
              <Copy className="h-3.5 w-3.5" />
              Copy /@{profile.username}
            </Button>
          )}
          <Link to="/dashboard/write">
            <Button size="sm">
              <PenLine className="h-3.5 w-3.5" />
              Write Something
            </Button>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Published Thoughts', value: stats.publishedCount, icon: BookOpen },
          { label: 'Profile Visits', value: stats.profileVisits, icon: Users },
          { label: 'Article Views', value: stats.articleViews, icon: Eye },
          { label: 'Total Reactions', value: stats.totalReactions, icon: Heart },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between text-stone-400">
              <span className="text-xs font-medium text-stone-500">{card.label}</span>
              <card.icon className="h-4 w-4" />
            </div>
            <p className="mt-3 font-serif text-4xl font-semibold text-stone-900">
              {loading ? '—' : card.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Activity */}
        <div className="rounded-2xl border border-stone-200/80 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-semibold">Recent Writing</h2>
            <Link
              to="/dashboard/thoughts"
              className="text-xs font-medium text-stone-500 hover:text-stone-900"
            >
              View all
            </Link>
          </div>

          {stats.recentArticles.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-stone-200 py-10 text-center">
              <p className="font-serif text-xl text-stone-700">Your archive is empty.</p>
              <p className="mt-1 text-xs text-stone-500">
                Publish your first thought and share your link in your Instagram bio.
              </p>
              <Link to="/dashboard/write" className="mt-4 inline-block">
                <Button size="sm">Write your first thought</Button>
              </Link>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-stone-100">
              {stats.recentArticles.map((art) => (
                <div key={art.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <Link
                      to={`/dashboard/write/${art.id}`}
                      className="block truncate font-serif text-lg font-semibold text-stone-900 hover:underline"
                    >
                      {art.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {art.category} · Updated {format(new Date(art.updated_at), 'MMM d, yyyy')}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                      art.status === 'published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : art.status === 'hidden'
                          ? 'bg-stone-100 text-stone-600'
                          : art.status === 'scheduled'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-sky-50 text-sky-700'
                    }`}
                  >
                    {art.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Most Popular Article + Quick Bio Link */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-stone-200/80 bg-white p-6">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-stone-400">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Most Popular Thought
            </div>

            {stats.mostPopular ? (
              <div className="mt-4">
                <h3 className="font-serif text-2xl font-semibold leading-snug text-stone-900">
                  {stats.mostPopular.article.title}
                </h3>
                <p className="mt-2 text-xs text-stone-500">
                  {stats.mostPopular.views.toLocaleString()} reads ·{' '}
                  {stats.mostPopular.article.category}
                </p>
                {profile && (
                  <Link
                    to={`/@${profile.username}/${stats.mostPopular.article.slug}`}
                    target="_blank"
                    className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-stone-900 underline-offset-4 hover:underline"
                  >
                    Open public piece <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-stone-500">
                Publish a thought and share your link to see your most-read piece here.
              </p>
            )}
          </div>

          {profile && (
            <div className="rounded-2xl border border-stone-200/80 bg-stone-900 p-6 text-stone-50">
              <p className="text-xs uppercase tracking-widest text-stone-400">Instagram Bio Link</p>
              <p className="mt-2 break-all font-mono text-sm text-stone-200">
                {getPublicProfileUrl(profile.username)}
              </p>
              <div className="mt-4 flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={copyBioLink}
                  className="bg-white text-stone-900 hover:bg-stone-100"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Link
                </Button>
                <Link to="/dashboard/profile">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-stone-300 hover:bg-stone-800 hover:text-white"
                  >
                    QR Code & Edit
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
