import { useState } from 'react';
import { CheckCircle2, MapPin, UserCheck, X } from 'lucide-react';
import { HOSPITAL_STAFF } from '../data/hospitalData';
import type { LanguageCode, StaffRequestConfirmation } from '../types/aparna';

interface StaffHelpModalProps {
  isOpen: boolean;
  language: LanguageCode;
  activeToken: string | null;
  onClose: () => void;
  onSpeakConfirmation: (text: string, lang: LanguageCode) => void;
}

export function StaffHelpModal({
  isOpen,
  language,
  activeToken,
  onClose,
  onSpeakConfirmation,
}: StaffHelpModalProps) {
  const [pickupSpot, setPickupSpot] = useState('Main Entrance Gate');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmation, setConfirmation] =
    useState<StaffRequestConfirmation | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const landmarks = [
    {
      value: 'Main Entrance Gate',
      labelHi: 'मुख्य प्रवेश द्वार (Main Gate)',
      labelEn: 'Main Entrance Gate',
    },
    {
      value: 'Registration Counter',
      labelHi: 'रजिस्ट्रेशन काउंटर (मुख्य द्वार के पास)',
      labelEn: 'Registration Counter (Near Main Gate)',
    },
    {
      value: 'Help Desk',
      labelHi: 'अस्पताल हेल्प डेस्क',
      labelEn: 'Hospital Help Desk',
    },
  ];

  const handleDispatch = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/staff-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: activeToken,
          currentLandmark: pickupSpot,
        }),
      });
      if (!res.ok) {
        throw new Error('Could not reach staff desk right now.');
      }
      const data = (await res.json()) as StaffRequestConfirmation;
      setConfirmation(data);

      const spokenText =
        language === 'hi'
          ? `चिंता न करें। हमारी स्टाफ साथी ${data.staff.name} लगभग ${data.etaMinutes} मिनट में आपके पास पहुँच रही हैं। कृपया वहीं प्रतीक्षा करें।`
          : `Please stay comfortably where you are. Our Patient Mitra ${data.staff.name} is on her way and will meet you in about ${data.etaMinutes} minutes.`;
      onSpeakConfirmation(spokenText, language);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send staff request.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setConfirmation(null);
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-6 w-6 text-teal-700 shrink-0" aria-hidden="true" />
            <h2
              id="staff-modal-title"
              className="font-display text-xl font-semibold text-slate-950"
            >
              {language === 'hi'
                ? 'हॉस्पिटल स्टाफ मदद (Sahayata Desk)'
                : 'Request Hospital Staff Escort'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close staff help dialog"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!confirmation ? (
          <div className="mt-5 space-y-5">
            <p className="text-base text-slate-700 leading-relaxed">
              {language === 'hi'
                ? 'हमारे पेशेंट मित्र स्टाफ आपके पास आकर आपको सही कमरे या काउंटर तक पहुँचा देंगे। आप अभी कहाँ खड़े हैं?'
                : 'A friendly Patient Mitra staff member will walk to you and guide you personally. Where are you waiting right now?'}
            </p>

            {activeToken && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800">
                <span className="font-semibold">
                  {language === 'hi' ? 'आपका टोकन: ' : 'Your Token: '}
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {activeToken}
                </span>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-800">
                {language === 'hi'
                  ? 'अपनी जगह चुनें:'
                  : 'Select your current landmark:'}
              </p>
              <div className="grid grid-cols-1 gap-2">
                {landmarks.map((lm) => (
                  <button
                    key={lm.value}
                    type="button"
                    onClick={() => setPickupSpot(lm.value)}
                    className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                      pickupSpot === lm.value
                        ? 'border-teal-700 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <MapPin
                      className={`h-4 w-4 shrink-0 ${
                        pickupSpot === lm.value
                          ? 'text-teal-700'
                          : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{language === 'hi' ? lm.labelHi : lm.labelEn}</span>
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <p className="text-sm font-medium text-amber-800">{errorMsg}</p>
            )}

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleDispatch}
                className="min-h-[48px] rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting
                  ? language === 'hi'
                    ? 'भेजा जा रहा है...'
                    : 'Notifying Staff...'
                  : language === 'hi'
                    ? 'स्टाफ को बुलाएँ'
                    : 'Call Patient Mitra Now'}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
              <div className="flex items-center gap-2 text-teal-900 font-display font-semibold text-base">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {language === 'hi'
                    ? 'सहायता संदेश भेज दिया गया है'
                    : 'Patient Mitra Dispatched'}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-800 leading-relaxed">
                {language === 'hi'
                  ? `${confirmation.staff.name} लगभग ${confirmation.etaMinutes} मिनट में "${landmarks.find((l) => l.value === pickupSpot)?.labelHi ?? pickupSpot}" पर आपके पास पहुँच रही हैं।`
                  : `${confirmation.staff.name} is walking to "${pickupSpot}" and will reach you in ~${confirmation.etaMinutes} minutes.`}
              </p>
              <p className="mt-2 font-mono text-xs text-slate-600 tabular-nums">
                Ticket: {confirmation.ticketId} · Desk: {HOSPITAL_STAFF[0].deskLocationEn}
              </p>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[48px] rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              {language === 'hi' ? 'ठीक है' : 'Done'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
