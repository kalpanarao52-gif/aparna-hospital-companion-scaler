import { useCallback, useEffect, useRef, useState } from 'react';
import { PhoneCall, Users } from 'lucide-react';
import { HeaderBar } from './components/HeaderBar';
import { HospitalWayfindingMap } from './components/HospitalWayfindingMap';
import { StaffHelpModal } from './components/StaffHelpModal';
import { TokenContinuityCard } from './components/TokenContinuityCard';
import { VoiceCompanionPanel } from './components/VoiceCompanionPanel';
import {
  EXACT_EN_GREETING,
  EXACT_HI_GREETING,
  HOSPITAL_NAME_EN,
  HOSPITAL_NAME_HI,
  HOSPITAL_STAFF,
} from './data/hospitalData';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';
import type {
  ChatApiResponse,
  ChatTurn,
  ConversationState,
  HospitalLocation,
  LanguageCode,
  SamplePatientToken,
} from './types/aparna';

function formatTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>(() => {
    if (typeof window === 'undefined') return 'hi';
    const saved = window.sessionStorage.getItem('aparna_language');
    return saved === 'en' ? 'en' : 'hi';
  });
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [conversationState, setConversationState] =
    useState<ConversationState>('NOT_REGISTERED');
  const [activeDestinationId, setActiveDestinationId] = useState<string | null>(
    'registration'
  );
  const [misunderstandingCount, setMisunderstandingCount] = useState(0);
  const [needsStaffEscalation, setNeedsStaffEscalation] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);

  const hasAttemptedInitialGreeting = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem('aparna_language', language);
  }, [language]);

  const {
    isSpeaking,
    isListening,
    isTranscribing,
    audioError,
    clearAudioError,
    speakText,
    playBase64Audio,
    stopSpeaking,
    startListening,
    stopListening,
  } = useVoiceAssistant();

  // Attempt spoken greeting on initial load (gracefully waits for tap if browser blocks autoplay)
  useEffect(() => {
    if (hasAttemptedInitialGreeting.current) return;
    hasAttemptedInitialGreeting.current = true;
    const greeting = language === 'en' ? EXACT_EN_GREETING : EXACT_HI_GREETING;
    void speakText(greeting, language);
  }, [speakText, language]);

  const sendToAparna = useCallback(
    async (options: {
      text: string;
      forceSimplify?: boolean;
      overrideLanguage?: LanguageCode;
      overrideToken?: string | null;
      overrideState?: ConversationState;
      silentPatientTurn?: boolean;
    }) => {
      const {
        text,
        forceSimplify = false,
        overrideLanguage,
        overrideToken,
        overrideState,
        silentPatientTurn = false,
      } = options;

      const targetLang = overrideLanguage ?? language;
      const tokenToSend =
        overrideToken !== undefined ? overrideToken : activeToken;
      const stateToSend = overrideState ?? conversationState;

      setApiError(null);
      clearAudioError();
      setIsThinking(true);

      const patientTurn: ChatTurn = {
        id: `p-${Date.now()}`,
        sender: 'patient',
        text: forceSimplify
          ? targetLang === 'hi'
            ? 'मुझे रास्ता समझ नहीं आया, कृपया आसान भाषा में दोबारा बताएं।'
            : "I didn't understand, please explain more simply."
          : text,
        language: targetLang,
        timestamp: formatTime(),
      };

      const updatedTurns = silentPatientTurn ? turns : [...turns, patientTurn];
      if (!silentPatientTurn) {
        setTurns(updatedTurns);
      }

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            language: targetLang,
            history: updatedTurns,
            activeToken: tokenToSend,
            conversationState: stateToSend,
            misunderstandingCount,
            forceSimplify,
          }),
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            (errBody as { error?: string }).error ||
              'Aparna could not respond right now.'
          );
        }

        const data = (await res.json()) as ChatApiResponse;

        setConversationState(data.conversationState);
        if (data.detectedToken) {
          setActiveToken(data.detectedToken);
        } else if (data.conversationState !== 'REGISTERED_WITH_TOKEN') {
          setActiveToken(null);
        }
        setActiveDestinationId(data.destinationId ?? null);
        setMisunderstandingCount(data.misunderstandingCount);
        setNeedsStaffEscalation(data.needsStaffEscalation);
        setLanguage(data.language);

        const aparnaTurn: ChatTurn = {
          id: `a-${Date.now()}`,
          sender: 'aparna',
          text: data.replyText,
          language: data.language,
          timestamp: formatTime(),
          simpleSteps: data.simpleSteps,
          destinationId: data.destinationId ?? undefined,
          isSimplifiedRepeat: data.didNotUnderstand && !data.needsStaffEscalation,
          isStaffEscalation: data.needsStaffEscalation,
          isMedicalRedirect: data.isMedicalRedirect,
          detectedToken: data.detectedToken ?? undefined,
        };

        setTurns((prev) => [...prev, aparnaTurn]);
        void playBase64Audio(data.audioBase64, data.replyText, data.language, {
          slow: Boolean(data.didNotUnderstand && !data.needsStaffEscalation),
        });
      } catch (err) {
        setApiError(
          err instanceof Error
            ? err.message
            : 'Unable to reach Aparna right now. Please try again.'
        );
      } finally {
        setIsThinking(false);
      }
    },
    [
      language,
      activeToken,
      conversationState,
      turns,
      misunderstandingCount,
      clearAudioError,
      playBase64Audio,
    ]
  );

  const handleChangeLanguage = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    clearAudioError();
    const greeting = nextLang === 'hi' ? EXACT_HI_GREETING : EXACT_EN_GREETING;
    if (turns.length === 0) {
      void speakText(greeting, nextLang);
    }
  };

  const handleMicToggle = () => {
    if (isListening) {
      stopListening();
      return;
    }
    void startListening(language, (transcript) => {
      void sendToAparna({ text: transcript });
    });
  };

  const handleRepeatSimply = () => {
    void sendToAparna({
      text: '',
      forceSimplify: true,
    });
  };

  const handleSelectSampleToken = (tokenObj: SamplePatientToken) => {
    setActiveToken(tokenObj.token);
    setConversationState('REGISTERED_WITH_TOKEN');
    setActiveDestinationId(tokenObj.departmentId);
    setMisunderstandingCount(0);
    setNeedsStaffEscalation(false);

    const prompt =
      language === 'hi'
        ? `मेरा टोकन ${tokenObj.token} है। मुझे अभी कहाँ जाना है और इसके बाद क्या करना है?`
        : `My token is ${tokenObj.token}. Where should I go right now and what is my next stop?`;

    void sendToAparna({
      text: prompt,
      overrideToken: tokenObj.token,
      overrideState: 'REGISTERED_WITH_TOKEN',
    });
  };

  const handleEnterCustomToken = (tokenCode: string) => {
    setActiveToken(tokenCode);
    setConversationState('REGISTERED_WITH_TOKEN');
    setMisunderstandingCount(0);
    setNeedsStaffEscalation(false);

    const prompt =
      language === 'hi'
        ? `मेरा टोकन ${tokenCode} है। कृपया मुझे रास्ता बताइए।`
        : `My hospital token is ${tokenCode}. Please guide me.`;

    void sendToAparna({
      text: prompt,
      overrideToken: tokenCode,
      overrideState: 'REGISTERED_WITH_TOKEN',
    });
  };

  const handleSelectMapLocation = (loc: HospitalLocation) => {
    const prompt =
      language === 'hi'
        ? `मुझे ${loc.nameHi} के बारे में बताइए, मुझे कहाँ जाना होगा?`
        : `Where is ${loc.nameEn}?`;

    void sendToAparna({ text: prompt });
  };

  const handleResetSession = () => {
    stopSpeaking();
    setTurns([]);
    setActiveToken(null);
    setConversationState('NOT_REGISTERED');
    setActiveDestinationId('registration');
    setMisunderstandingCount(0);
    setNeedsStaffEscalation(false);
    setApiError(null);
    clearAudioError();
    const greeting = language === 'hi' ? EXACT_HI_GREETING : EXACT_EN_GREETING;
    void speakText(greeting, language);
  };

  const handleAskNextStepForToken = () => {
    if (!activeToken) return;
    const prompt =
      language === 'hi'
        ? `मेरे टोकन ${activeToken} के अनुसार अभी मुझे कहाँ जाना है?`
        : `For my token ${activeToken}, please tell me where I should go.`;
    void sendToAparna({ text: prompt });
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-slate-900">
      <HeaderBar
        language={language}
        onRequestStaffHelp={() => setIsStaffModalOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {apiError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
          >
            {apiError}
          </div>
        )}

        {/* Balanced 2-Column Accessible Layout on Desktop (1440px) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Primary Column: Voice-First Companion */}
          <div className="lg:col-span-7">
            <VoiceCompanionPanel
              language={language}
              onChangeLanguage={handleChangeLanguage}
              turns={turns}
              isThinking={isThinking}
              isSpeaking={isSpeaking}
              isListening={isListening}
              isTranscribing={isTranscribing}
              audioError={audioError}
              activeToken={activeToken}
              misunderstandingCount={misunderstandingCount}
              needsStaffEscalation={needsStaffEscalation}
              onSendMessage={(text) => void sendToAparna({ text })}
              onMicToggle={handleMicToggle}
              onSpeakText={(text, lang, slow) =>
                void speakText(text, lang, { slow })
              }
              onStopSpeaking={stopSpeaking}
              onRepeatSimply={handleRepeatSimply}
              onRequestStaffHelp={() => setIsStaffModalOpen(true)}
              onResetSession={handleResetSession}
            />
          </div>

          {/* Secondary Column: Token Continuity + Interactive Floor Map */}
          <div className="space-y-6 lg:col-span-5">
            <TokenContinuityCard
              language={language}
              activeToken={activeToken}
              onSelectToken={handleSelectSampleToken}
              onEnterCustomToken={handleEnterCustomToken}
              onClearToken={() => {
                setActiveToken(null);
                setConversationState('NOT_REGISTERED');
                setActiveDestinationId('registration');
              }}
              onAskNextStep={handleAskNextStepForToken}
            />

            <HospitalWayfindingMap
              language={language}
              activeDestinationId={activeDestinationId}
              onSelectLocation={handleSelectMapLocation}
            />
          </div>
        </div>

        {/* Sahayata Desk / Physical Staff Help Section */}
        <section
          id="help-desk"
          aria-label="Hospital Staff Help Desk"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-slate-900">
                <Users className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold">
                  {language === 'hi'
                    ? 'सहायता डेस्क और पेशेंट मित्र (In-Person Staff Help)'
                    : 'Sahayata Help Desk & Patient Mitra Escorts'}
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {language === 'hi'
                  ? 'अस्पताल के हेल्प डेस्क पर सहायता उपलब्ध है'
                  : 'Hospital staff assistance is available at the Help Desk'}
              </p>

              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
                {HOSPITAL_STAFF.map((member) => (
                  <div key={member.id}>
                    <span className="font-semibold text-slate-900">
                      {member.name}
                    </span>{' '}
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>{' '}
                    <span>
                      {language === 'hi' ? member.roleHi : member.roleEn}
                    </span>{' '}
                    <span aria-hidden="true" className="text-slate-400">
                      ·
                    </span>{' '}
                    <span className="text-slate-600">{member.languages}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsStaffModalOpen(true)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-teal-700 bg-teal-50 px-5 py-3 text-sm font-semibold text-teal-900 hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {language === 'hi'
                  ? 'स्टाफ सहायता माँगें'
                  : 'Request Personal Escort'}
              </span>
            </button>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 pt-2 text-xs text-slate-500 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-4">
          <span>
            Aparna · Hospital Navigation Companion (Demo Prototype)
          </span>
          <span>
            Navigation assistance only · Never provides medical diagnosis or prescriptions
          </span>
        </div>
      </footer>

      <StaffHelpModal
        isOpen={isStaffModalOpen}
        language={language}
        activeToken={activeToken}
        onClose={() => setIsStaffModalOpen(false)}
        onSpeakConfirmation={(text, lang) => void speakText(text, lang)}
      />
    </div>
  );
}
