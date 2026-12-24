import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Feather,
  Sparkles,
  Palette,
  Lock,
  MessageCircleHeart,
  BarChart3,
  Instagram,
  Check,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { THEME_LIST } from '@/lib/themes';
import type { ThemeId } from '@/types/database';
import { ProfilePreviewCard } from '@/components/ProfilePreviewCard';
import { SetupNoticeBanner } from '@/components/SetupNoticeBanner';
import { Button } from '@/components/ui/Button';

export function LandingPage() {
  const { user, profile } = useAuth();
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>('vanilla-dreams');

  useEffect(() => {
    document.title = 'Reverie — Your Personal Portfolio of Thoughts';
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      <SetupNoticeBanner />

      {/* Minimal Editorial Navbar */}
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-stone-50">
              <Feather className="h-4 w-4" />
            </span>
            <span className="font-serif text-2xl font-semibold tracking-tight">Reverie</span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm text-stone-600 md:flex">
            <a href="#themes" className="transition-colors hover:text-stone-900">
              Themes
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-stone-900">
              How it works
            </a>
            <a href="#features" className="transition-colors hover:text-stone-900">
              Features
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                {profile?.username && (
                  <Link
                    to={`/@${profile.username}`}
                    className="hidden text-sm text-stone-600 hover:text-stone-900 sm:inline-block"
                  >
                    /@{profile.username}
                  </Link>
                )}
                <Link to="/dashboard">
                  <Button size="sm">Open Studio</Button>
                </Link>
              </>
            ) : (
              <>
                <Link to="/auth?mode=login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/auth?mode=register">
                  <Button size="sm">Create Your Reverie</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-5 pb-20 pt-14 sm:pt-20 lg:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-600 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-700" />
              <span>A little piece of you · Built for Instagram bios</span>
            </div>

            <h1 className="mt-7 font-serif text-5xl font-semibold leading-[1.06] tracking-tight text-stone-900 sm:text-6xl lg:text-[4.25rem]">
              Your thoughts deserve their own space.
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
              Create your own little corner of the internet. Share your thoughts, stories and
              experiences with the world — crafted like an editorial journal, not a noisy social
              feed.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to={user ? '/dashboard' : '/auth?mode=register'}>
                <Button size="lg" className="w-full sm:w-auto">
                  {user ? 'Go to Your Dashboard' : 'Create Your Reverie'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#themes">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Explore the Experience
                </Button>
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-stone-500">
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-stone-800" /> Personal link: /@yourname
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-stone-800" /> 7 curated aesthetic themes
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-stone-800" /> Distraction-free reading
              </span>
            </div>
          </div>

          {/* Interactive Mobile Profile Preview */}
          <div className="lg:col-span-5">
            <div className="mx-auto max-w-sm">
              <ProfilePreviewCard
                displayName="Aanya Mehta"
                username="aanya"
                bio="Collecting quiet mornings, handwritten letters, and half-finished poems."
                themeId={selectedTheme}
                instagramUrl="https://instagram.com"
                linkedinUrl="https://linkedin.com"
                websiteUrl="https://reverie.app"
              />
              <div className="mt-4 flex items-center justify-center gap-2">
                {THEME_LIST.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSelectedTheme(theme.id)}
                    title={theme.name}
                    className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                      selectedTheme === theme.id
                        ? 'scale-110 border-stone-900 ring-2 ring-stone-900/20'
                        : 'border-stone-300'
                    }`}
                    style={{ backgroundColor: theme.bg }}
                  />
                ))}
              </div>
              <p className="mt-2 text-center text-xs text-stone-500">
                Previewing <span className="font-medium text-stone-800">{THEME_LIST.find((t) => t.id === selectedTheme)?.name}</span> — tap any swatch
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Seven Aesthetic Themes Showcase */}
      <section id="themes" className="border-y border-stone-200/80 bg-white py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-400">
              Seven Complete Identities
            </p>
            <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
              An atmosphere for every voice.
            </h2>
            <p className="mt-4 text-base text-stone-600">
              Every theme reimagines your entire public space — background texture, serif
              typography, surfaces, borders, and accent tones. Switch anytime with one click.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {THEME_LIST.map((theme) => {
              const active = selectedTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setSelectedTheme(theme.id)}
                  className={`group rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                    active ? 'ring-2 ring-stone-900 ring-offset-2' : ''
                  } ${theme.textureClass || ''}`}
                  style={{
                    backgroundColor: theme.bg,
                    color: theme.text,
                    borderColor: theme.border,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {theme.swatch.map((hex, i) => (
                        <span
                          key={i}
                          className="h-4 w-4 rounded-full border border-black/10"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                    >
                      {theme.isDark ? 'Dark' : 'Light'}
                    </span>
                  </div>
                  <h3 className="mt-5 font-serif text-2xl font-semibold">{theme.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.muted }}>
                    {theme.subtitle}
                  </p>
                  <p className="mt-4 text-[11px] font-medium italic opacity-80">{theme.mood}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-5 py-20">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-400">
            Three quiet steps
          </p>
          <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            From your mind to your bio in minutes.
          </h2>
        </div>

        <div className="mt-14 grid gap-8 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Claim your personal link',
              desc: 'Pick your unique /@username, upload a circular portrait, write a short bio, and choose one of seven aesthetic themes.',
            },
            {
              step: '02',
              title: 'Publish without clutter',
              desc: 'Write essays, poems, reflections, or late-night notes in a calm editor. Save drafts, schedule posts, or hide pieces anytime.',
            },
            {
              step: '03',
              title: 'Place it in your Instagram bio',
              desc: 'Visitors tap your link, land on a mobile-first gallery of your thoughts, react, and optionally leave you a quiet note.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-stone-200/80 bg-white p-7 shadow-sm"
            >
              <span className="font-serif text-3xl italic text-stone-400">{item.step}</span>
              <h3 className="mt-4 font-serif text-2xl font-semibold text-stone-900">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-stone-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="border-t border-stone-200/80 bg-white py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-400">
              Thoughtfully Engineered
            </p>
            <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
              Everything you need to own your writing.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Instagram,
                title: 'Made for Instagram Bio Traffic',
                desc: 'Lightning-fast mobile layout with circular portrait, bold display typography, and instant QR code generation.',
              },
              {
                icon: Palette,
                title: 'Seven Editorial Themes',
                desc: 'From Vanilla Dreams to Midnight and After Hours — preview live before saving to your public page.',
              },
              {
                icon: Feather,
                title: 'Distraction-Free Studio',
                desc: 'Rich text formatting, auto-saved drafts, reading time estimates, scheduling, hide/unhide, and clean cover images.',
              },
              {
                icon: MessageCircleHeart,
                title: 'Moderated Anonymous Notes',
                desc: 'Let visitors leave a little note on your profile while you approve, reject, or disable submissions anytime.',
              },
              {
                icon: BarChart3,
                title: 'Privacy-First Analytics',
                desc: 'Track profile visits, article reads, and reactions over time without storing intrusive visitor personal data.',
              },
              {
                icon: Lock,
                title: 'Granular Privacy Controls',
                desc: 'Keep your profile private, hide specific entries, password-protect personal pieces, or export your writing anytime.',
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-6"
              >
                <feature.icon className="h-5 w-5 text-stone-800" />
                <h3 className="mt-4 font-serif text-xl font-semibold text-stone-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-4xl px-5 py-24 text-center">
        <p className="font-serif text-lg italic text-stone-500">A little piece of you.</p>
        <h2 className="mt-3 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
          Ready to build your quiet corner of the internet?
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base text-stone-600">
          Claim your username, pick your theme, and publish your first thought in under two
          minutes.
        </p>
        <div className="mt-8 flex justify-center">
          <Link to={user ? '/dashboard' : '/auth?mode=register'}>
            <Button size="lg">
              {user ? 'Open Your Studio' : 'Create Your Reverie'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200/80 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-xs text-stone-500 sm:flex-row">
          <div className="flex items-center gap-2">
            <Feather className="h-4 w-4 text-stone-800" />
            <span className="font-serif text-lg font-semibold text-stone-900">Reverie</span>
            <span>— Your personal portfolio of thoughts.</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/auth?mode=login" className="hover:text-stone-900">
              Sign in
            </Link>
            <Link to="/auth?mode=register" className="hover:text-stone-900">
              Get started
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
