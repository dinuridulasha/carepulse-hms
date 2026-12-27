import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, LogIn } from 'lucide-react';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import { useAuth } from '../context/AuthContext';

const SLIDES = [
  {
    url: 'https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&w=1400&q=80',
    alt: 'CarePulse clinical specialists collaborating in hospital',
  },
  {
    url: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1400&q=80',
    alt: 'Hospital physicians reviewing patient diagnostics',
  },
  {
    url: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1400&q=80',
    alt: 'Modern CarePulse hospital care wing and reception',
  },
  {
    url: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&w=1400&q=80',
    alt: 'Senior medical consultant providing patient care',
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const goToPrev = () => {
    setActiveSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  };

  const goToNext = () => {
    setActiveSlide((prev) => (prev + 1) % SLIDES.length);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicHeader />

      {/* Light Hero Section (Stacked Top-to-Bottom) */}
      <main className="flex-1 bg-gradient-to-b from-white via-slate-50 to-sky-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 py-8 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10 sm:space-y-12">
          {/* Top Section: Wide Auto-Sliding Live Photo Banner */}
          <div className="relative w-full h-[280px] md:h-[380px] rounded-2xl overflow-hidden shadow-md border border-slate-200/80 dark:border-slate-700 bg-gradient-to-br from-sky-100 via-teal-50 to-sky-200 dark:from-slate-800 dark:via-slate-800 dark:to-slate-900 group">
            {SLIDES.map((slide, index) => (
              <img
                key={slide.url}
                src={slide.url}
                alt={slide.alt}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-in-out ${
                  index === activeSlide
                    ? 'opacity-100 scale-100'
                    : 'opacity-0 scale-105 pointer-events-none'
                }`}
              />
            ))}

            <div
              className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-900/45 via-slate-900/10 to-transparent pointer-events-none"
              aria-hidden="true"
            />

            {/* Subtle Prev / Next Buttons */}
            <button
              type="button"
              onClick={goToPrev}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-slate-700 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goToNext}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-slate-700 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Indicator Dots */}
            <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-2">
              {SLIDES.map((slide, index) => (
                <button
                  key={slide.url}
                  type="button"
                  onClick={() => setActiveSlide(index)}
                  aria-label={`Show slide ${index + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    index === activeSlide
                      ? 'w-7 bg-white shadow-sm'
                      : 'w-2 bg-white/60 hover:bg-white/90'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Bottom Section: Centered Text & CTA */}
          <div className="text-center flex flex-col items-center space-y-5 max-w-2xl mx-auto pb-4">
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight text-slate-900 dark:text-white">
              Unified Clinical &amp;{' '}
              <span className="bg-gradient-to-r from-sky-600 to-teal-600 dark:from-sky-400 dark:to-teal-400 bg-clip-text text-transparent">
                Operational Care
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              Manage Patient Admissions, Appointments, Electronic Medical Records (EMR), Laboratory
              Diagnostics, Pharmacy Inventory, and Billing in one secure platform.
            </p>

            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-sky-600 to-teal-600 hover:from-sky-700 hover:to-teal-700 text-white text-sm sm:text-base font-semibold shadow-lg shadow-sky-600/20 transition-all hover:-translate-y-0.5"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In to Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
