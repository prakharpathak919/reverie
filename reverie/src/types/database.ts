export type ThemeId =
  | 'vanilla-dreams'
  | 'midnight'
  | 'lavender-haze'
  | 'forest-mind'
  | 'rose-letters'
  | 'after-hours'
  | 'golden-hour';

export type ArticleStatus = 'draft' | 'published' | 'hidden' | 'scheduled';
export type ArticleVisibility = 'public' | 'private' | 'password';
export type MessageStatus = 'pending' | 'approved' | 'rejected';
export type ReactionType = 'love' | 'inspired' | 'relatable' | 'thoughtful';

export interface Profile {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string;
  instagram_url: string;
  linkedin_url: string;
  website_url: string;
  theme: ThemeId;
  is_public: boolean;
  allow_anonymous_messages: boolean;
  created_at: string;
  updated_at: string;
}

export interface Article {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image: string;
  category: string;
  tags: string[];
  status: ArticleStatus;
  visibility: ArticleVisibility;
  published_at: string | null;
  scheduled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AnonymousMessage {
  id: string;
  profile_id: string;
  nickname: string;
  message: string;
  status: MessageStatus;
  visitor_fingerprint?: string;
  created_at: string;
}

export interface Reaction {
  id: string;
  article_id: string;
  reaction_type: ReactionType;
  visitor_identifier: string;
  created_at: string;
}

export interface ArticleView {
  id: string;
  article_id: string;
  viewed_at: string;
  anonymous_session_id: string;
}

export interface ProfileView {
  id: string;
  profile_id: string;
  viewed_at: string;
  anonymous_session_id: string;
}

export const ARTICLE_CATEGORIES = [
  'Reflection',
  'Story',
  'Poetry',
  'Essay',
  'Letter',
  'Journal',
  'Opinion',
  'Travel',
  'Notes',
] as const;

export const REACTION_META: Record<ReactionType, { emoji: string; label: string }> = {
  love: { emoji: '❤️', label: 'Love' },
  inspired: { emoji: '✨', label: 'Inspired' },
  relatable: { emoji: '🌱', label: 'Relatable' },
  thoughtful: { emoji: '💭', label: 'Thought-provoking' },
};
