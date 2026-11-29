import { useState } from 'react';
import {
  Building2,
  ClipboardCheck,
  FileText,
  FlaskConical,
  HelpCircle,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldAlert,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  EXACT_EN_GREETING,
  EXACT_HI_GREETING,
  HOSPITAL_LOCATIONS,
} from '../data/hospitalData';
import type { ChatTurn, LanguageCode } from '../types/aparna';

interface VoiceCompanionPanelProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  turns: ChatTurn[];
  isThinking: boolean;
  isSpeaking: boolean;
  isListening: boolean;
  isTranscribing: boolean;
  audioError: string | null;
  activeToken: string | null;
  misunderstandingCount: number;
  needsStaffEscalation: boolean;
  onSendMessage: (text: string) => void;
  onMicToggle: () => void;
  onSpeakText: (text: string, lang: LanguageCode, slow?: boolean) => void;
  onStopSpeaking: () => void;
  onRepeatSimply: () => void;
  onRequestStaffHelp: () => void;
  onResetSession: () => void;
}

const APARNA_PORTRAIT =
  '/src/assets/images/aparna_companion_avatar_1795932282783.jpg';

export function VoiceCompanionPanel({
  language,
  onChangeLanguage,
  turns,
  isThinking,
  isSpeaking,
  isListening,
  isTranscribing,
  audioError,
  activeToken,
  misunderstandingCount,
  needsStaffEscalation,
  onSendMessage,
  onMicToggle,
  onSpeakText,
  onStopSpeaking,
  onRepeatSimply,
  onRequestStaffHelp,
  onResetSession,
}: VoiceCompanionPanelProps) {
  const [typedInput, setTypedInput] = useState('');
  const [portraitFailed, setPortraitFailed] = useState(false);

  const latestAparnaTurn =
    [...turns].reverse().find((t) => t.sender === 'aparna') ?? null;

  const greetingText =
    language === 'hi' ? EXACT_HI_GREETING : EXACT_EN_GREETING;

  const displayedMainText = latestAparnaTurn?.text ?? greetingText;
  const displayedLang = latestAparnaTurn?.language ?? language;

  const activeLocation = latestAparnaTurn?.destinationId
    ? HOSPITAL_LOCATIONS.find((l) => l.id === latestAparnaTurn.destinationId)
    : null;

  const quickActions = [
    {
      id: 'reg',
      icon: ClipboardCheck,
      titleHi: 'रजिस्ट्रेशन काउंटर',
      titleEn: 'Registration Counter',
      subHi: 'मुख्य द्वार के पास',
      subEn: 'Near Main Entrance Gate',
      promptHi: 'मुझे रजिस्ट्रेशन करवाना है, रजिस्ट्रेशन काउंटर कहाँ है?',
      promptEn: 'Where is the hospital registration counter?',
    },
    {
      id: 'dept',
      icon: Building2,
      titleHi: 'विभाग खोजें (OPD)',
      titleEn: 'Find Department',
      subHi: 'जनरल, बाल रोग, हृदय रोग',
      subEn: 'General, Child Care, Cardiology',
      promptHi: 'ओपीडी और डॉक्टर के विभाग कहाँ हैं?',
      promptEn: 'Where are the OPD departments?',
    },
    {
      id: 'lab',
      icon: FlaskConical,
      titleHi: 'खून जांच लैब',
      titleEn: 'Blood Test Lab',
      subHi: activeToken
        ? 'भूतल · ब्लॉक A, कमरा 114'
        : 'पहले रजिस्ट्रेशन और टोकन',
      subEn: activeToken
        ? 'Ground Floor · Block A, Room 114'
        : 'Doctor advised a blood test',
      promptHi: activeToken
        ? `मेरा टोकन ${activeToken} है, पैथोलॉजी लैब कहाँ है?`
        : 'डॉक्टर ने खून की जांच बोली है, मुझे कहाँ जाना होगा?',
      promptEn: activeToken
        ? `My token is ${activeToken}. Where is the Pathology Lab?`
        : 'The doctor advised a blood test, where should I go?',
    },
    {
      id: 'reports',
      icon: FileText,
      titleHi: 'रिपोर्ट प्राप्त करें',
      titleEn: 'Collect Reports',
      subHi: 'जांच रिपोर्ट सहायता',
      subEn: 'Diagnostic Report Assistance',
      promptHi: 'मुझे अपनी जांच की रिपोर्ट कहाँ से मिलेगी?',
      promptEn: 'Where do I collect my diagnostic test reports?',
    },
  ];

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedInput.trim();
    if (!cleaned || isThinking) return;
    setTypedInput('');
    onSendMessage(cleaned);
  };

  return (
    <section
      id="companion"
      aria-label="Aparna Voice Companion"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"
    >
      {/* Top Toolbar: Language Segmented Switcher & New Session */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div
            role="group"
            aria-label="Language selection"
            className="inline-flex rounded-xl bg-slate-100 p-1"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage('hi')}
              className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                language === 'hi'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              हिन्दी (Hindi)
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                language === 'en'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              English
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetSession}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{language === 'hi' ? 'नई बातचीत' : 'Start Over'}</span>
        </button>
      </div>

      {/* Aparna Persona Header & Spoken Greeting */}
      <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-teal-50 sm:h-28 sm:w-28">
          {!portraitFailed ? (
            <img
              src={APARNA_PORTRAIT}
              alt="Aparna, warm hospital companion"
              referrerPolicy="no-referrer"
              onError={() => setPortraitFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-teal-700 text-white">
              <span className="font-display text-2xl font-bold">अपर्णा</span>
              <span className="text-xs text-teal-100">Aparna</span>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="font-display font-semibold text-slate-900">
              {language === 'hi'
                ? 'अपर्णा · आपकी हॉस्पिटल साथी'
                : 'Aparna · Hospital Companion'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {language === 'hi'
                ? 'अस्पताल नेविगेशन सहायता'
                : 'Hospital Navigation Companion'}
            </span>
            {activeToken && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-teal-800 tabular-nums">
                  {language === 'hi' ? `टोकन ${activeToken}` : `Token ${activeToken}`}
                </span>
              </>
            )}
          </div>

          <h1 className="mt-2 font-display text-xl font-semibold leading-snug text-slate-950 sm:text-2xl [text-wrap:balance]">
            {displayedMainText}
          </h1>

          {/* Active audio bars ONLY when actually speaking or listening */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {isSpeaking ? (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl border border-teal-700 bg-teal-50 px-5 py-2.5 text-sm font-semibold text-teal-900 hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="flex h-4 items-center gap-0.5" aria-hidden="true">
                  <span className="h-3 w-1 rounded-full bg-teal-700 animate-voice-bar" />
                  <span
                    className="h-4 w-1 rounded-full bg-teal-700 animate-voice-bar"
                    style={{ animationDelay: '0.15s' }}
                  />
                  <span
                    className="h-2.5 w-1 rounded-full bg-teal-700 animate-voice-bar"
                    style={{ animationDelay: '0.3s' }}
                  />
                </span>
                <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {language === 'hi'
                    ? 'आवाज़ रोकें'
                    : 'Stop Voice'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onSpeakText(
                    displayedMainText,
                    displayedLang,
                    Boolean(latestAparnaTurn?.isSimplifiedRepeat)
                  )
                }
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl border border-slate-300 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
                <span>
                  {language === 'hi'
                    ? 'अपर्णा की आवाज़ सुनें'
                    : 'Hear Aparna Speak'}
                </span>
              </button>
            )}

            {latestAparnaTurn && (
              <button
                type="button"
                onClick={onRepeatSimply}
                disabled={isThinking || isListening || isTranscribing}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HelpCircle className="h-5 w-5 text-amber-700 shrink-0" aria-hidden="true" />
                <span>
                  {language === 'hi'
                    ? 'समझ नहीं आया · आसान बताएं'
                    : "Didn't Understand · Explain Simply"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Primary Focal Anchor: Giant Accessible Voice Input Button */}
      <div className="mt-6">
        <button
          type="button"
          onClick={onMicToggle}
          disabled={isThinking || isTranscribing}
          className={`flex w-full min-h-[72px] items-center justify-center gap-4 rounded-2xl px-6 py-4 text-lg font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60 ${
            isListening
              ? 'bg-amber-700 text-white hover:bg-amber-800'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          {isListening ? (
            <>
              <MicOff className="h-7 w-7 shrink-0" aria-hidden="true" />
              <span>
                {language === 'hi'
                  ? 'सुन रही हूँ... अपनी बात पूरी बोलें, या समाप्त होने पर दबाएँ'
                  : 'Listening... Finish speaking, or tap when done'}
              </span>
            </>
          ) : isTranscribing || isThinking ? (
            <>
              <RefreshCw className="h-6 w-6 animate-spin shrink-0" aria-hidden="true" />
              <span>
                {isTranscribing
                  ? language === 'hi'
                    ? 'आपकी आवाज़ समझ रही हूँ...'
                    : 'Understanding your voice...'
                  : language === 'hi'
                    ? 'अपर्णा जवाब तैयार कर रही हैं...'
                    : 'Aparna is preparing directions...'}
              </span>
            </>
          ) : (
            <>
              <Mic className="h-7 w-7 shrink-0" aria-hidden="true" />
              <span>
                {language === 'hi'
                  ? 'बोलने के लिए यहाँ दबाएँ (Tap to Speak)'
                  : 'Tap to Speak with Aparna'}
              </span>
            </>
          )}
        </button>

        {audioError && (
          <p
            role="status"
            className="mt-2.5 text-sm font-medium text-amber-800"
          >
            {audioError}
          </p>
        )}
      </div>

      {/* Simple Step-by-Step Landmarks for Current Guidance */}
      {latestAparnaTurn?.simpleSteps && latestAparnaTurn.simpleSteps.length > 0 && (
        <div className="mt-6 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {language === 'hi'
                ? 'आसान रास्ता (कदम दर कदम)'
                : 'Simple Step-by-Step Way'}
            </h2>
            {activeLocation && activeLocation.directionsVerified && (
              <span className="text-sm font-medium text-teal-800">
                {language === 'hi'
                  ? activeLocation.landmarksHi || activeLocation.floorLabelHi
                  : activeLocation.landmarksEn || activeLocation.floorLabelEn}
              </span>
            )}
          </div>

          <ol className="mt-3 space-y-2.5">
            {latestAparnaTurn.simpleSteps.map((step, idx) => (
              <li
                key={`${idx}-${step.slice(0, 16)}`}
                className="flex items-start gap-3 text-base text-slate-800 leading-relaxed"
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 font-mono text-sm font-semibold text-teal-900 tabular-nums">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          {misunderstandingCount === 1 && !needsStaffEscalation && (
            <p className="mt-3 text-sm font-medium text-slate-600">
              {language === 'hi'
                ? 'हमने रास्ता आसान शब्दों में बताया है। अगर फिर भी कठिनाई हो, तो कृपया दोबारा "समझ नहीं आया" दबाएँ।'
                : 'Directions have been simplified using clear landmarks. Still unsure? Tap "Didn\'t Understand" once more for personal staff help.'}
            </p>
          )}
        </div>
      )}

      {/* 2-Attempt Unsuccessful Comprehension -> Direct Staff Escalation */}
      {needsStaffEscalation && (
        <div
          role="region"
          aria-label="Hospital staff escalation"
          className="mt-6 rounded-2xl border border-amber-300 bg-amber-50/70 p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-amber-900 font-display font-semibold text-base">
                <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {language === 'hi'
                    ? 'हमारे हॉस्पिटल स्टाफ आपकी मदद के लिए तैयार हैं'
                    : 'Let Our Hospital Staff Walk With You'}
                </span>
              </div>
              <p className="text-sm text-amber-950 leading-relaxed">
                {language === 'hi'
                  ? 'चिंता बिल्कुल न करें। कृपया अस्पताल के हेल्प डेस्क पर जाइए या नीचे दबाकर हमारे हॉस्पिटल स्टाफ से सहायता लें।'
                  : 'Please do not worry. Please visit the hospital Help Desk, or tap below to request assistance from our hospital staff.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestStaffHelp}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-800 px-5 py-3 text-sm font-semibold text-white hover:bg-amber-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {language === 'hi'
                  ? 'स्टाफ को अभी बुलाएँ'
                  : 'Call Staff Escort'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Clinical Boundary Redirect Notice (if triggered) */}
      {latestAparnaTurn?.isMedicalRedirect && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
          <ShieldAlert className="mt-0.5 h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
          <span>
            {language === 'hi'
              ? 'जानकारी: अपर्णा केवल रास्ता और प्रक्रिया बताने के लिए हैं। बीमारी की जांच या दवा के लिए कृपया ओपीडी में डॉक्टर से मिलें।'
              : 'Note: Aparna only helps with hospital navigation. Please consult a doctor at Registration or General OPD for medical advice or prescriptions.'}
          </span>
        </div>
      )}

      {/* 4 Large Touch-Friendly Quick Help Tiles */}
      <div className="mt-7 border-t border-slate-200 pt-6">
        <p className="text-sm font-medium text-slate-600">
          {language === 'hi'
            ? 'या अपनी ज़रूरत के अनुसार नीचे से एक विकल्प चुनें:'
            : 'Or tap a common hospital service directly:'}
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isThinking}
                onClick={() =>
                  onSendMessage(
                    language === 'hi' ? item.promptHi : item.promptEn
                  )
                }
                className="flex min-h-[68px] items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left hover:border-teal-600 hover:bg-teal-50/50 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200 text-teal-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-base font-semibold text-slate-900">
                    {language === 'hi' ? item.titleHi : item.titleEn}
                  </span>
                  <span className="block text-sm text-slate-600">
                    {language === 'hi' ? item.subHi : item.subEn}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Accessible Text Input Fallback */}
      <form onSubmit={handleSubmitText} className="mt-6 flex gap-2.5">
        <label htmlFor="aparna-text-input" className="sr-only">
          {language === 'hi'
            ? 'अपना सवाल या टोकन नंबर लिखें'
            : 'Type your question or token number'}
        </label>
        <input
          id="aparna-text-input"
          type="text"
          value={typedInput}
          onChange={(e) => setTypedInput(e.target.value)}
          placeholder={
            language === 'hi'
              ? 'लिखकर पूछें (जैसे: मेरा टोकन AS-104 है, कहाँ जाऊँ?)'
              : 'Type here (e.g., My token is AS-104, where do I go?)'
          }
          className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!typedInput.trim() || isThinking}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{language === 'hi' ? 'पूछें' : 'Ask'}</span>
        </button>
      </form>

      {/* Quiet Role, Privacy & Clinical Safety Disclaimer */}
      <p className="mt-4 text-xs text-slate-500">
        {language === 'hi'
          ? 'अपर्णा केवल हॉस्पिटल में रास्ता बताने वाली साथी हैं—वह पंजीकरण नहीं करतीं, टोकन नहीं बनातीं, नाम या आधार जैसी निजी जानकारी नहीं माँगतीं और कोई चिकित्सीय सलाह नहीं देतीं।'
          : 'Aparna is strictly a hospital navigation companion—she does not register patients, issue tokens, collect personal details, or give medical advice.'}
      </p>

      {/* Recent Conversation Log */}
      {turns.length > 0 && (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500">
            {language === 'hi' ? 'बातचीत का विवरण' : 'Conversation History'}
          </h3>
          <div className="mt-3 max-h-56 space-y-3 overflow-y-auto pr-1">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex flex-col gap-1 rounded-xl p-3 text-sm ${
                  turn.sender === 'patient'
                    ? 'bg-slate-100 text-slate-900 ml-6'
                    : 'bg-teal-50/60 text-slate-900 mr-6'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">
                    {turn.sender === 'patient'
                      ? language === 'hi'
                        ? 'आप (मरीज़)'
                        : 'You'
                      : language === 'hi'
                        ? 'अपर्णा'
                        : 'Aparna'}
                  </span>
                  <span className="tabular-nums">{turn.timestamp}</span>
                </div>
                <p className="leading-relaxed">{turn.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
