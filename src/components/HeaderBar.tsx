import { PhoneCall } from 'lucide-react';
import type { LanguageCode } from '../types/aparna';

interface HeaderBarProps {
  language: LanguageCode;
  onRequestStaffHelp: () => void;
}

export function HeaderBar({ language, onRequestStaffHelp }: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#companion"
          className="font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-xl"
        >
          Aparna · Hospital Companion
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="#companion"
            className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {language === 'hi' ? 'अपर्णा साथी' : 'Voice Companion'}
          </a>
          <a
            href="#tokens"
            className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {language === 'hi' ? 'टोकन जानकारी' : 'Patient Tokens'}
          </a>
          <a
            href="#wayfinding"
            className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {language === 'hi' ? 'अस्पताल नक्शा' : 'Hospital Map'}
          </a>
          <a
            href="#help-desk"
            className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {language === 'hi' ? 'सहायता डेस्क' : 'Staff Desk'}
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onRequestStaffHelp}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {language === 'hi' ? 'स्टाफ मदद बुलाएँ' : 'Request Staff Help'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
