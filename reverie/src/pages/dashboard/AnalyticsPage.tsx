import { useEffect, useState } from 'react';
import { format, subDays, eachDayOfInterval } from 'date-fns';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Eye, Users, Heart, TrendingUp } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Article } from '@/types/database';

interface DayPoint {
  date: string;
  profileViews: number;
  articleViews: number;
}

interface ArticlePerf {
  article: Article;
  views: number;
  reactions: number;
}

export function AnalyticsPage() {
  const { user, profile } = useAuth();
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [series, setSeries] = useState<DayPoint[]>([]);
  const [totals, setTotals] = useState({ profileVisits: 0, articleViews: 0, reactions: 0 });
  const [topArticles, setTopArticles] = useState<ArticlePerf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadAnalytics() {
      if (!supabase || !user || !profile) {
        setLoading(false);
        return;
      }
      setLoading(true);

      const since = subDays(new Date(), rangeDays - 1);
      const sinceIso = since.toISOString();

      const { data: articlesData } = await supabase
        .from('articles')
        .select('*')
        .eq('user_id', user.id);

      const articles = (articlesData || []) as Article[];
      const articleIds = articles.map((a) => a.id);

      const { data: profileViewsData } = await supabase
        .from('profile_views')
        .select('viewed_at')
        .eq('profile_id', profile.id)
        .gte('viewed_at', sinceIso);

      let articleViewsData: { article_id: string; viewed_at: string }[] = [];
      let reactionsData: { article_id: string }[] = [];

      if (articleIds.length > 0) {
        const [avRes, reactRes] = await Promise.all([
          supabase
            .from('article_views')
            .select('article_id, viewed_at')
            .in('article_id', articleIds)
            .gte('viewed_at', sinceIso),
          supabase.from('reactions').select('article_id').in('article_id', articleIds),
        ]);
        articleViewsData = (avRes.data || []) as { article_id: string; viewed_at: string }[];
        reactionsData = (reactRes.data || []) as { article_id: string }[];
      }

      const days = eachDayOfInterval({ start: since, end: new Date() });
      const dayMap: Record<string, DayPoint> = {};
      for (const d of days) {
        const key = format(d, 'yyyy-MM-dd');
        dayMap[key] = { date: format(d, 'MMM d'), profileViews: 0, articleViews: 0 };
      }

      for (const pv of profileViewsData || []) {
        const key = format(new Date(pv.viewed_at), 'yyyy-MM-dd');
        if (dayMap[key]) dayMap[key].profileViews += 1;
      }

      const viewsPerArticle: Record<string, number> = {};
      for (const av of articleViewsData) {
        const key = format(new Date(av.viewed_at), 'yyyy-MM-dd');
        if (dayMap[key]) dayMap[key].articleViews += 1;
        viewsPerArticle[av.article_id] = (viewsPerArticle[av.article_id] || 0) + 1;
      }

      const reactionsPerArticle: Record<string, number> = {};
      for (const r of reactionsData) {
        reactionsPerArticle[r.article_id] = (reactionsPerArticle[r.article_id] || 0) + 1;
      }

      const perf: ArticlePerf[] = articles
        .map((article) => ({
          article,
          views: viewsPerArticle[article.id] || 0,
          reactions: reactionsPerArticle[article.id] || 0,
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 6);

      if (active) {
        setSeries(Object.values(dayMap));
        setTotals({
          profileVisits: (profileViewsData || []).length,
          articleViews: articleViewsData.length,
          reactions: reactionsData.length,
        });
        setTopArticles(perf);
        setLoading(false);
      }
    }

    loadAnalytics();
    return () => {
      active = false;
    };
  }, [user, profile, rangeDays]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-serif text-4xl font-semibold tracking-tight">Analytics</h1>
          <p className="mt-1 text-sm text-stone-500">
            Privacy-respecting traffic overview — no personal visitor identities stored.
          </p>
        </div>

        <div className="flex gap-2">
          {([7, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRangeDays(days)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                rangeDays === days
                  ? 'bg-stone-900 text-white'
                  : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100'
              }`}
            >
              Last {days} days
            </button>
          ))}
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: `Profile Visits (${rangeDays}d)`, value: totals.profileVisits, icon: Users },
          { label: `Article Reads (${rangeDays}d)`, value: totals.articleViews, icon: Eye },
          { label: 'All-Time Reactions', value: totals.reactions, icon: Heart },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-stone-200/80 bg-white p-5">
            <div className="flex items-center justify-between text-stone-400">
              <span className="text-xs font-medium text-stone-500">{item.label}</span>
              <item.icon className="h-4 w-4" />
            </div>
            <p className="mt-3 font-serif text-4xl font-semibold text-stone-900">
              {loading ? '—' : item.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Traffic Chart */}
      <div className="rounded-3xl border border-stone-200/80 bg-white p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold">Daily Views</h2>
          <div className="flex items-center gap-4 text-xs text-stone-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-stone-900" /> Profile Visits
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Article Views
            </span>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ece7e1" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#78716c' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#78716c' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #e7e5e4',
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="profileViews"
                name="Profile Visits"
                stroke="#1c1917"
                fill="#1c1917"
                fillOpacity={0.08}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="articleViews"
                name="Article Views"
                stroke="#d97706"
                fill="#d97706"
                fillOpacity={0.12}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Article Performance */}
      <div className="rounded-3xl border border-stone-200/80 bg-white p-6">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-stone-700" />
          <h2 className="font-serif text-2xl font-semibold">Article Performance</h2>
        </div>

        {topArticles.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">Publish thoughts to see read performance here.</p>
        ) : (
          <div className="mt-4 divide-y divide-stone-100">
            {topArticles.map((row) => (
              <div key={row.article.id} className="flex items-center justify-between gap-4 py-3.5">
                <div className="min-w-0">
                  <p className="truncate font-serif text-lg font-semibold text-stone-900">
                    {row.article.title}
                  </p>
                  <p className="text-xs text-stone-500">{row.article.category}</p>
                </div>
                <div className="flex shrink-0 items-center gap-5 text-xs text-stone-600">
                  <span>{row.views} reads</span>
                  <span>{row.reactions} reactions</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
