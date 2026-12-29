import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { WhatsAppIcon } from '@/components/ui/SocialIcons';
import { getLocalizedStudioContact } from '@/features/public/data/publicEditorialContent';
import { useI18n } from '@/hooks/useI18n';

const LABELS = {
  fr: {
    backToTop: 'Revenir en haut',
    whatsapp: 'Contacter sur WhatsApp',
  },
  en: {
    backToTop: 'Back to top',
    whatsapp: 'Chat on WhatsApp',
  },
  ar: {
    backToTop: 'العودة إلى الأعلى',
    whatsapp: 'تواصل عبر واتساب',
  },
} as const;

export function FloatingActions() {
  const { locale } = useI18n();
  const [showTop, setShowTop] = useState(false);
  const contact = getLocalizedStudioContact(locale);
  const labels = LABELS[locale];

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 320);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="fixed bottom-5 end-5 z-30 flex flex-col items-center gap-3 sm:bottom-6 sm:end-6 print:hidden">
      <AnimatePresence>
        {showTop && (
          <motion.button
            key="back-to-top"
            type="button"
            initial={{ opacity: 0, scale: 0.8, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
            transition={{ duration: 0.2 }}
            aria-label={labels.backToTop}
            title={labels.backToTop}
            onClick={scrollToTop}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-champagne/45 bg-obsidian/92 text-champagne shadow-dark backdrop-blur-md transition-colors duration-200 hover:border-champagne hover:bg-champagne hover:text-obsidian cursor-pointer"
          >
            <ArrowUp className="h-4.5 w-4.5" />
          </motion.button>
        )}
      </AnimatePresence>

      <a
        href={contact.whatsappUrl}
        target="_blank"
        rel="noreferrer noopener"
        aria-label={labels.whatsapp}
        title={labels.whatsapp}
        className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_12px_28px_-8px_rgba(37,211,102,0.65)] transition-transform duration-200 hover:scale-105 hover:brightness-105"
      >
        <WhatsAppIcon className="h-6 w-6" />
      </a>
    </div>
  );
}

