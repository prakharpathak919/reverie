import { Instagram, Linkedin, Globe, ArrowUpRight } from 'lucide-react';
import { getTheme } from '@/lib/themes';
import { getInitials } from '@/lib/utils';
import type { ThemeId } from '@/types/database';

interface PreviewThought {
  title: string;
  excerpt: string;
  category: string;
  date: string;
  readTime: string;
}

interface ProfilePreviewCardProps {
  displayName: string;
  username: string;
  bio: string;
  avatarUrl?: string;
  themeId: ThemeId;
  instagramUrl?: string;
  linkedinUrl?: string;
  websiteUrl?: string;
  sampleThoughts?: PreviewThought[];
  compact?: boolean;
}

const DEFAULT_SAMPLE_THOUGHTS: PreviewThought[] = [
  {
    title: 'Notes from a rainy Tuesday in Dublin',
    excerpt: 'Sometimes the quietest cities teach you the loudest things about who you are becoming.',
    category: 'Reflection',
    date: 'Dec 18',
    readTime: '3 min read',
  },
  {
    title: 'On collecting unfinished conversations',
    excerpt: 'A small archive of sentences I wish I had written down the moment they were spoken.',
    category: 'Essay',
    date: 'Dec 04',
    readTime: '4 min read',
  },
];

export function ProfilePreviewCard({
  displayName,
  username,
  bio,
  avatarUrl,
  themeId,
  instagramUrl,
  linkedinUrl,
  websiteUrl,
  sampleThoughts = DEFAULT_SAMPLE_THOUGHTS,
  compact = false,
}: ProfilePreviewCardProps) {
  const theme = getTheme(themeId);

  return (
    <div
      className={`overflow-hidden rounded-[2rem] border shadow-xl transition-all duration-300 ${theme.textureClass || ''}`}
      style={{
        backgroundColor: theme.bg,
        color: theme.text,
        borderColor: theme.border,
      }}
    >
      <div className={compact ? 'px-5 py-7' : 'px-6 py-9 sm:px-8'}>
        {/* Circular photo + bold editorial display name */}
        <div className="flex flex-col items-center text-center">
          <div
            className="h-20 w-20 overflow-hidden rounded-full border-2 shadow-sm"
            style={{ borderColor: theme.border, backgroundColor: theme.surface }}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center font-serif text-2xl font-semibold"
                style={{ color: theme.accent }}
              >
                {getInitials(displayName || 'Reverie')}
              </div>
            )}
          </div>

          <h3 className="mt-4 font-serif text-2xl font-bold tracking-tight sm:text-3xl">
            {displayName || 'Your Name'}
          </h3>
          <p className="mt-0.5 text-xs tracking-wide" style={{ color: theme.muted }}>
            @{username || 'username'}
          </p>

          {bio && (
            <p
              className="mt-3 max-w-xs text-xs leading-relaxed sm:text-sm"
              style={{ color: theme.muted }}
            >
              {bio}
            </p>
          )}

          {(instagramUrl || linkedinUrl || websiteUrl) && (
            <div className="mt-4 flex items-center gap-2.5">
              {instagramUrl && (
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full border"
                  style={{ borderColor: theme.border, backgroundColor: theme.surface }}
                >
                  <Instagram className="h-3.5 w-3.5" />
                </span>
              )}
              {linkedinUrl && (
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full border"
                  style={{ borderColor: theme.border, backgroundColor: theme.surface }}
                >
                  <Linkedin className="h-3.5 w-3.5" />
                </span>
              )}
              {websiteUrl && (
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full border"
                  style={{ borderColor: theme.border, backgroundColor: theme.surface }}
                >
                  <Globe className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          )}
        </div>

        {/* Editorial divider */}
        <div
          className="my-6 h-px w-full opacity-70"
          style={{ backgroundColor: theme.border }}
        />

        {/* Published Thoughts */}
        <div className="space-y-3.5">
          {sampleThoughts.map((item, idx) => (
            <div
              key={idx}
              className="rounded-2xl border p-4 text-left transition-colors"
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
              }}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className="rounded-full px-2.5 py-0.5 font-medium"
                  style={{
                    backgroundColor: theme.badgeBg,
                    color: theme.badgeText,
                  }}
                >
                  {item.category}
                </span>
                <span style={{ color: theme.muted }}>
                  {item.date} · {item.readTime}
                </span>
              </div>
              <div className="mt-2.5 flex items-start justify-between gap-2">
                <h4 className="font-serif text-lg font-semibold leading-snug">
                  {item.title}
                </h4>
                <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 opacity-60" />
              </div>
              {!compact && (
                <p
                  className="mt-1.5 line-clamp-2 text-xs leading-relaxed"
                  style={{ color: theme.muted }}
                >
                  {item.excerpt}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-6 text-center text-[11px]" style={{ color: theme.muted }}>
          Crafted on <span className="font-serif italic">Reverie</span>
        </div>
      </div>
    </div>
  );
}
