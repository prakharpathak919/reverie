import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Search,
  PenLine,
  Eye,
  EyeOff,
  Trash2,
  CopyPlus,
  ExternalLink,
  Edit3,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { ARTICLE_CATEGORIES, type Article, type ArticleStatus } from '@/types/database';
import { getReadingTime, slugify } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

export function MyThoughtsPage() {
  const { user, profile } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [deleteTarget, setDeleteTarget] = useState<Article | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadArticles = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('articles')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (error) {
      toast.error(error.message);
    } else {
      setArticles((data || []) as Article[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  const handleToggleHide = async (article: Article) => {
    if (!supabase) return;
    const nextStatus: ArticleStatus = article.status === 'hidden' ? 'published' : 'hidden';
    const updates: Partial<Article> = {
      status: nextStatus,
      published_at:
        nextStatus === 'published' && !article.published_at
          ? new Date().toISOString()
          : article.published_at,
    };

    const { error } = await supabase.from('articles').update(updates).eq('id', article.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(nextStatus === 'hidden' ? 'Thought hidden from public.' : 'Thought is now live.');
    loadArticles();
  };

  const handleDuplicate = async (article: Article) => {
    if (!supabase || !user) return;
    const newTitle = `${article.title} (Copy)`;
    const { error } = await supabase.from('articles').insert({
      user_id: user.id,
      title: newTitle,
      slug: `${slugify(article.title)}-${Date.now().toString(36).slice(-4)}`,
      excerpt: article.excerpt,
      content: article.content,
      cover_image: article.cover_image,
      category: article.category,
      tags: article.tags,
      status: 'draft',
      visibility: article.visibility,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Duplicated as a draft.');
    loadArticles();
  };

  const handleDeleteConfirm = async () => {
    if (!supabase || !deleteTarget) return;
    setDeleting(true);
    const { error } = await supabase.from('articles').delete().eq('id', deleteTarget.id);
    setDeleting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Thought deleted.');
    setDeleteTarget(null);
    loadArticles();
  };

  const filtered = articles.filter((a) => {
    const matchesSearch =
      !search.trim() ||
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.excerpt.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === 'All' || a.category === categoryFilter;
    const matchesStatus = statusFilter === 'All' || a.status === statusFilter;
    return matchesSearch && matchesCat && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-4xl font-semibold tracking-tight">My Thoughts</h1>
          <p className="mt-1 text-sm text-stone-500">
            Create, edit, hide, duplicate, or delete everything you&apos;ve written.
          </p>
        </div>
        <Link to="/dashboard/write">
          <Button>
            <PenLine className="h-4 w-4" /> Write Something
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200/80 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            className="pl-10"
            placeholder="Search by title or excerpt..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-700 focus:outline-none"
        >
          <option value="All">All categories</option>
          {ARTICLE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-700 focus:outline-none"
        >
          <option value="All">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="hidden">Hidden</option>
          <option value="scheduled">Scheduled</option>
        </select>
      </div>

      {/* Articles List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-stone-200/60" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-14 text-center">
          <p className="font-serif text-2xl text-stone-700">No thoughts match your filter.</p>
          <p className="mt-1 text-sm text-stone-500">
            Start a new entry or clear your search filters.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((art) => (
            <div
              key={art.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200/80 bg-white p-5 transition-shadow hover:shadow-sm sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-medium capitalize ${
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
                  <span className="text-stone-400">·</span>
                  <span className="text-stone-600">{art.category}</span>
                  <span className="text-stone-400">·</span>
                  <span className="text-stone-500">{getReadingTime(art.content)} min read</span>
                  <span className="text-stone-400">·</span>
                  <span className="text-stone-500">
                    {format(new Date(art.updated_at), 'MMM d, yyyy')}
                  </span>
                </div>

                <Link
                  to={`/dashboard/write/${art.id}`}
                  className="mt-2 block truncate font-serif text-2xl font-semibold text-stone-900 hover:underline"
                >
                  {art.title}
                </Link>
                {art.excerpt && (
                  <p className="mt-1 line-clamp-1 text-sm text-stone-500">{art.excerpt}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Link to={`/dashboard/write/${art.id}`}>
                  <Button variant="ghost" size="icon" title="Edit">
                    <Edit3 className="h-4 w-4" />
                  </Button>
                </Link>
                {profile && (
                  <Link to={`/@${profile.username}/${art.slug}`} target="_blank">
                    <Button variant="ghost" size="icon" title="Preview">
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </Link>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleToggleHide(art)}
                  title={art.status === 'hidden' ? 'Unhide & publish' : 'Hide from public'}
                >
                  {art.status === 'hidden' ? (
                    <Eye className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDuplicate(art)}
                  title="Duplicate as draft"
                >
                  <CopyPlus className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteTarget(art)}
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4 text-rose-600" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this thought?"
        description={`"${deleteTarget?.title}" and its reactions will be permanently removed.`}
        confirmLabel="Delete permanently"
        destructive
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
