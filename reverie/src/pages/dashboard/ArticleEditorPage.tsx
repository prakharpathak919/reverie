import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Eye,
  Save,
  Send,
  Calendar,
  EyeOff,
  ImagePlus,
  Loader2,
  X,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import {
  ARTICLE_CATEGORIES,
  type Article,
  type ArticleStatus,
  type ArticleVisibility,
} from '@/types/database';
import {
  getReadingTime,
  getWordCount,
  sanitizeHtml,
  slugify,
  validateImageFile,
} from '@/lib/utils';
import { getTheme } from '@/lib/themes';
import { RichTextEditor } from '@/components/editor/RichTextEditor';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';

export function ArticleEditorPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [category, setCategory] = useState<string>('Reflection');
  const [tagsInput, setTagsInput] = useState('');
  const [visibility, setVisibility] = useState<ArticleVisibility>('public');
  const [articlePassword, setArticlePassword] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [existingSlug, setExistingSlug] = useState('');
  const [dirty, setDirty] = useState(false);
  const [lastAutosaved, setLastAutosaved] = useState<string>('');

  const draftKey = `reverie_draft_${id || 'new'}`;
  const isInitialMount = useRef(true);

  useEffect(() => {
    async function load() {
      if (!id) {
        const cached = localStorage.getItem(draftKey);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            setTitle(parsed.title || '');
            setExcerpt(parsed.excerpt || '');
            setContent(parsed.content || '');
            setCategory(parsed.category || 'Reflection');
            setTagsInput(parsed.tagsInput || '');
            setCoverImage(parsed.coverImage || '');
          } catch {
            // ignore corrupted local draft
          }
        }
        setLoading(false);
        return;
      }

      if (!supabase || !user) return;
      const { data, error } = await supabase
        .from('articles')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error || !data) {
        toast.error('Article not found.');
        navigate('/dashboard/thoughts');
        return;
      }

      const art = data as Article;
      setTitle(art.title);
      setExcerpt(art.excerpt || '');
      setContent(art.content || '');
      setCoverImage(art.cover_image || '');
      setCategory(art.category || 'Reflection');
      setTagsInput((art.tags || []).join(', '));
      setVisibility(art.visibility || 'public');
      setScheduledAt(art.scheduled_at ? art.scheduled_at.slice(0, 16) : '');
      setExistingSlug(art.slug);
      setLoading(false);
    }

    load();
  }, [id, user, navigate, draftKey]);

  // Auto-save draft to localStorage every 3 seconds when modified
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    setDirty(true);
    const timer = setTimeout(() => {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ title, excerpt, content, category, tagsInput, coverImage })
      );
      setLastAutosaved(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 2500);
    return () => clearTimeout(timer);
  }, [title, excerpt, content, category, tagsInput, coverImage, draftKey]);

  // Unsaved changes browser warning
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !supabase || !user) return;

    const validationError = validateImageFile(file, 8);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    setUploadingCover(true);
    const ext = file.name.split('.').pop() || 'jpg';
    const filePath = `${user.id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('covers').upload(filePath, file, {
      upsert: true,
    });
    setUploadingCover(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    const { data } = supabase.storage.from('covers').getPublicUrl(filePath);
    setCoverImage(data.publicUrl);
    toast.success('Cover image uploaded.');
  };

  const handleSave = async (targetStatus: ArticleStatus) => {
    if (!supabase || !user) {
      toast.error('Supabase is not configured.');
      return;
    }
    if (!title.trim()) {
      toast.error('Please add a title before saving.');
      return;
    }
    if (targetStatus === 'scheduled' && !scheduledAt) {
      toast.error('Select a future date and time to schedule publication.');
      return;
    }
    if (visibility === 'password' && !id && !articlePassword.trim()) {
      toast.error('Enter a passphrase for password-protected visibility.');
      return;
    }

    setSaving(true);
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 8);

    const slug =
      existingSlug ||
      `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`;

    const payload = {
      user_id: user.id,
      title: title.trim(),
      slug,
      excerpt: excerpt.trim(),
      content,
      cover_image: coverImage.trim(),
      category,
      tags,
      status: targetStatus,
      visibility,
      published_at:
        targetStatus === 'published' ? new Date().toISOString() : null,
      scheduled_at:
        targetStatus === 'scheduled' && scheduledAt
          ? new Date(scheduledAt).toISOString()
          : null,
    };

    let savedId = id;
    if (id) {
      const { error } = await supabase
        .from('articles')
        .update(payload)
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) {
        setSaving(false);
        toast.error(error.message);
        return;
      }
    } else {
      const { data, error } = await supabase
        .from('articles')
        .insert(payload)
        .select('id')
        .single();
      if (error || !data) {
        setSaving(false);
        toast.error(error?.message || 'Could not save article.');
        return;
      }
      savedId = data.id;
    }

    // Store hashed password server-side if password visibility selected
    if (savedId && visibility === 'password' && articlePassword.trim()) {
      await supabase.rpc('set_article_password', {
        p_article_id: savedId,
        p_plain_password: articlePassword.trim(),
      });
    } else if (savedId && visibility !== 'password') {
      await supabase.rpc('set_article_password', {
        p_article_id: savedId,
        p_plain_password: '',
      });
    }

    setSaving(false);
    setDirty(false);
    localStorage.removeItem(draftKey);

    const labels: Record<ArticleStatus, string> = {
      draft: 'Saved as draft.',
      published: 'Published to your Reverie!',
      hidden: 'Saved as hidden.',
      scheduled: 'Scheduled for publication.',
    };
    toast.success(labels[targetStatus]);
    navigate('/dashboard/thoughts');
  };

  const words = getWordCount(content);
  const readMinutes = getReadingTime(content);
  const previewTheme = getTheme(profile?.theme);

  if (loading) {
    return <div className="py-20 text-center text-sm text-stone-500">Loading editor...</div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-4xl font-semibold tracking-tight">
            {id ? 'Edit Thought' : 'Write Something'}
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            {words} words · {readMinutes} min read
            {lastAutosaved && ` · Draft auto-saved locally at ${lastAutosaved}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-3.5 w-3.5" /> Preview
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={() => handleSave('draft')}
          >
            <Save className="h-3.5 w-3.5" /> Save Draft
          </Button>
          <Button size="sm" disabled={saving} onClick={() => handleSave('published')}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Publish Now
          </Button>
        </div>
      </div>

      {/* Main Writing Canvas */}
      <div className="space-y-5 rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-8">
        {/* Optional Cover Image */}
        <div>
          {coverImage ? (
            <div className="relative overflow-hidden rounded-2xl border border-stone-200">
              <img src={coverImage} alt="Cover" className="max-h-64 w-full object-cover" />
              <button
                type="button"
                onClick={() => setCoverImage('')}
                className="absolute right-3 top-3 rounded-full bg-stone-900/75 p-1.5 text-white hover:bg-stone-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-stone-300 px-3.5 py-2 text-xs font-medium text-stone-600 transition-colors hover:border-stone-500 hover:text-stone-900">
              {uploadingCover ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              <span>{uploadingCover ? 'Uploading cover...' : 'Add optional cover image'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCoverUpload}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Title */}
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Give your thought a headline..."
          maxLength={220}
          className="w-full border-none bg-transparent font-serif text-3xl font-bold tracking-tight text-stone-900 placeholder:text-stone-300 focus:outline-none sm:text-4xl"
        />

        {/* Short Description / Excerpt */}
        <Textarea
          rows={2}
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="A short one-line description shown on your public profile..."
          className="border-stone-100 bg-stone-50/70"
        />

        {/* Rich Text Editor */}
        <RichTextEditor value={content} onChange={setContent} />
      </div>

      {/* Metadata & Publishing Options */}
      <div className="grid gap-5 rounded-3xl border border-stone-200/80 bg-white p-6 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-700">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-800 focus:outline-none"
          >
            {ARTICLE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-700">
            Tags (comma separated)
          </label>
          <Input
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="life, midnight, travel"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-stone-700">Visibility</label>
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as ArticleVisibility)}
            className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-800 focus:outline-none"
          >
            <option value="public">Public (visible on your profile)</option>
            <option value="private">Private (only you can read)</option>
            <option value="password">Password-protected (requires passphrase)</option>
          </select>
        </div>

        {visibility === 'password' ? (
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-stone-700">
              <Lock className="h-3.5 w-3.5" /> Reader Passphrase
            </label>
            <Input
              type="password"
              value={articlePassword}
              onChange={(e) => setArticlePassword(e.target.value)}
              placeholder={id ? 'Leave blank to keep current passphrase' : 'Set a secret passphrase'}
            />
          </div>
        ) : (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-stone-700">
              Schedule publication (optional)
            </label>
            <Input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2 sm:col-span-2">
          <Button
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() => handleSave('scheduled')}
          >
            <Calendar className="h-3.5 w-3.5" /> Schedule
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() => handleSave('hidden')}
          >
            <EyeOff className="h-3.5 w-3.5" /> Save as Hidden
          </Button>
        </div>
      </div>

      {/* Live Reading Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm">
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-7 shadow-2xl sm:p-10"
            style={{
              backgroundColor: previewTheme.bg,
              color: previewTheme.text,
              borderColor: previewTheme.border,
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="rounded-full px-3 py-1 text-xs font-medium"
                style={{ backgroundColor: previewTheme.badgeBg, color: previewTheme.badgeText }}
              >
                {category} · Preview
              </span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-full p-1.5 opacity-70 hover:opacity-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <h2 className="mt-5 font-serif text-4xl font-bold leading-tight">
              {title || 'Untitled Thought'}
            </h2>
            {excerpt && (
              <p className="mt-3 font-editorial text-lg" style={{ color: previewTheme.muted }}>
                {excerpt}
              </p>
            )}
            {coverImage && (
              <img
                src={coverImage}
                alt="Cover preview"
                className="mt-6 max-h-72 w-full rounded-2xl object-cover"
              />
            )}
            <div
              className={`reverie-prose prose mt-7 max-w-none ${
                previewTheme.isDark ? 'prose-invert' : 'prose-stone'
              }`}
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(content) }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
