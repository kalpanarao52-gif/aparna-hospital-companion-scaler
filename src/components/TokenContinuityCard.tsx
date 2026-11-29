import { useState } from 'react';
import { ArrowRight, Ticket, X } from 'lucide-react';
import { SAMPLE_PATIENT_TOKENS } from '../data/hospitalData';
import type { LanguageCode, SamplePatientToken } from '../types/aparna';

interface TokenContinuityCardProps {
  language: LanguageCode;
  activeToken: string | null;
  onSelectToken: (tokenObj: SamplePatientToken) => void;
  onEnterCustomToken: (tokenCode: string) => void;
  onClearToken: () => void;
  onAskNextStep: () => void;
}

export function TokenContinuityCard({
  language,
  activeToken,
  onSelectToken,
  onEnterCustomToken,
  onClearToken,
  onAskNextStep,
}: TokenContinuityCardProps) {
  const [customInput, setCustomInput] = useState('');

  const matchedSample = activeToken
    ? SAMPLE_PATIENT_TOKENS.find((t) => t.token === activeToken) ?? null
    : null;

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customInput.trim().toUpperCase();
    if (!cleaned) return;
    const found = SAMPLE_PATIENT_TOKENS.find(
      (t) =>
        t.token === cleaned ||
        t.token === `AS-${cleaned.replace(/^AS-?/i, '')}`
    );
    if (found) {
      onSelectToken(found);
    } else {
      onEnterCustomToken(cleaned);
    }
    setCustomInput('');
  };

  return (
    <section
      id="tokens"
      aria-label="Hospital Token Continuity"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {language === 'hi'
              ? 'अस्पताल से मिला टोकन (Token Continuity)'
              : 'Hospital-Issued Token'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {language === 'hi'
              ? 'रजिस्ट्रेशन काउंटर पर हॉस्पिटल स्टाफ आपको टोकन देते हैं। अपना टोकन यहाँ बताकर मार्गदर्शन प्राप्त करें।'
              : 'Hospital staff at the Registration Counter issue your token. Enter or select a sample hospital-issued token below.'}
          </p>
        </div>
        {activeToken && (
          <button
            type="button"
            onClick={onClearToken}
            aria-label="Clear active token"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Active Remembered Token State */}
      {activeToken ? (
        <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Ticket className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
              <span className="font-mono text-xl font-bold text-slate-950 tabular-nums">
                {activeToken}
              </span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="text-sm font-medium text-slate-700">
                {language === 'hi' ? 'टोकन याद है' : 'Token Remembered'}
              </span>
            </div>

            {matchedSample && (
              <span className="font-mono text-xs font-semibold text-teal-900 tabular-nums">
                {language === 'hi'
                  ? `चरण ${matchedSample.stepNumber}/${matchedSample.totalSteps}`
                  : `Step ${matchedSample.stepNumber} of ${matchedSample.totalSteps}`}
              </span>
            )}
          </div>

          {matchedSample ? (
            <div className="mt-3 space-y-2 text-sm">
              <p className="text-slate-800">
                <span className="font-semibold">
                  {language === 'hi' ? 'अभी कहाँ जाना है: ' : 'Current Stop: '}
                </span>
                {language === 'hi'
                  ? matchedSample.currentStepHi
                  : matchedSample.currentStepEn}
              </p>
              <p className="text-slate-600">
                <span className="font-semibold">
                  {language === 'hi' ? 'इसके बाद: ' : 'Next Stop: '}
                </span>
                {language === 'hi'
                  ? matchedSample.nextStopHi
                  : matchedSample.nextStopEn}
              </p>
              <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500 tabular-nums">
                  {language === 'hi'
                    ? `अनुमानित प्रतीक्षा ~${matchedSample.estimatedWaitMins} मिनट`
                    : `Est. wait ~${matchedSample.estimatedWaitMins} mins`}
                </span>
                <button
                  type="button"
                  onClick={onAskNextStep}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    {language === 'hi' ? 'रास्ता सुनें' : 'Guide Me Now'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-700">
              {language === 'hi'
                ? `अपर्णा ने आपका टोकन ${activeToken} याद कर लिया है। आप अब किसी भी विभाग या रिपोर्ट के बारे में पूछ सकते हैं।`
                : `Aparna has saved token ${activeToken}. Ask where to go next or which counter to visit.`}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-4 text-sm text-slate-600">
          {language === 'hi'
            ? 'अभी कोई टोकन नहीं बताया गया है। पहले मुख्य द्वार के पास रजिस्ट्रेशन काउंटर से टोकन लें, या नीचे से सैंपल टोकन चुनें।'
            : 'No token provided yet. Complete registration at the Registration Counter near the Main Entrance Gate, or tap a sample hospital-issued token below.'}
        </div>
      )}

      {/* Sample Patient Token Buttons */}
      <div className="mt-4">
        <p className="text-xs font-semibold text-slate-500">
          {language === 'hi'
            ? 'उदाहरण टोकन चुनें (Sample Fictional Tokens):'
            : 'Tap a Sample Hospital-Issued Token:'}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {SAMPLE_PATIENT_TOKENS.map((item) => {
            const isSelected = activeToken === item.token;
            return (
              <button
                key={item.token}
                type="button"
                onClick={() => onSelectToken(item)}
                className={`min-h-[44px] rounded-xl border px-3.5 py-2 font-mono text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-600 hover:bg-teal-50/50'
                }`}
              >
                {item.token}
              </button>
            );
          })}
        </div>
      </div>

      {/* Voluntary Token Entry */}
      <form onSubmit={handleCustomSubmit} className="mt-4 flex gap-2">
        <label htmlFor="custom-token-input" className="sr-only">
          {language === 'hi'
            ? 'अस्पताल से मिला टोकन नंबर लिखें'
            : 'Enter hospital-issued token number'}
        </label>
        <input
          id="custom-token-input"
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          placeholder={
            language === 'hi'
              ? 'अस्पताल से मिला टोकन लिखें (जैसे AS-104)'
              : 'Enter hospital token (e.g. AS-104)'
          }
          className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!customInput.trim()}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {language === 'hi' ? 'टोकन बताएं' : 'Use Token'}
        </button>
      </form>
    </section>
  );
}
