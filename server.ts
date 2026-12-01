import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  EXACT_EN_GREETING,
  EXACT_EN_MEDICAL_BOUNDARY_RESPONSE,
  EXACT_EN_UNVERIFIED_HELP_DESK_RESPONSE,
  EXACT_HI_BLOOD_TEST_REG_RESPONSE,
  EXACT_HI_GREETING,
  EXACT_HI_MEDICAL_BOUNDARY_RESPONSE,
  EXACT_HI_UNVERIFIED_HELP_DESK_RESPONSE,
  HOSPITAL_LOCATIONS,
  HOSPITAL_NAME_EN,
  HOSPITAL_NAME_HI,
  HOSPITAL_STAFF,
  SAMPLE_PATIENT_TOKENS,
  buildUnverifiedLocationReply,
  buildVerifiedDirectionReply,
  extractConfirmedTokenFromText,
  getLocationById,
  hasUnrecognizedTokenAttempt,
  isLocationVerifiedForDirections,
  toAsciiNumerals,
} from './src/data/hospitalData.ts';
import type {
  ChatApiResponse,
  ChatTurn,
  ConversationState,
  LanguageCode,
  SamplePatientToken,
} from './src/types/aparna.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 1,
  retryOn429 = false
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('500') ||
        msg.includes('ECONNRESET') ||
        (retryOn429 &&
          (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')));
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw lastErr;
}

// In-memory LRU-style cache, flight deduplication & quota cooldown for TTS clips
const ttsCache = new Map<string, string>();
const ttsInFlight = new Map<string, Promise<string | null>>();
const MAX_TTS_CACHE = 120;
let ttsQuotaCooldownUntil = 0;

function parseTtsRetryDelayMs(msg: string): number {
  const jsonDelayMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (jsonDelayMatch) {
    const seconds = Number(jsonDelayMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 24 * 60 * 60 * 1000);
    }
  }
  if (/PerDay|GenerateRequestsPerDay/i.test(msg)) {
    return 12 * 60 * 60 * 1000;
  }
  return 60_000;
}

const HINDI_VOICE_STYLE =
  'स्पष्ट, मधुर और शांत भारतीय महिला आवाज़, शुद्ध मानक हिन्दी (hi-IN) उच्चारण, सहज और स्थिर गति।';
const HINDI_SLOW_VOICE_STYLE =
  'वही स्पष्ट, मधुर और शांत भारतीय महिला आवाज़ (hi-IN), लेकिन सामान्य से धीमी और ठहरी हुई गति से बोलें। हर छोटे वाक्य के बीच हल्का विराम लें ताकि मरीज़ आसानी से समझ सकें।';
const ENGLISH_VOICE_STYLE =
  'Single consistent warm Indian female hospital companion voice (Aparna) speaking natural, gentle, clear Indian English at a calm, unhurried pace with steady pitch.';
const ENGLISH_SLOW_VOICE_STYLE =
  'Same single consistent warm Indian female hospital companion voice (Aparna), speaking noticeably more slowly and gently with brief pauses between short sentences so the patient can follow each step easily.';

function setTtsCache(key: string, value: string): void {
  if (ttsCache.size >= MAX_TTS_CACHE) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(key, value);
}

function numberToHindiWords(numStr: string): string {
  const digitWords: Record<string, string> = {
    '0': 'शून्य',
    '1': 'एक',
    '2': 'दो',
    '3': 'तीन',
    '4': 'चार',
    '5': 'पाँच',
    '6': 'छह',
    '7': 'सात',
    '8': 'आठ',
    '9': 'नौ',
  };
  return numStr
    .split('')
    .map((d) => digitWords[d] ?? d)
    .join(' ');
}

// Normalize ONLY non-Devanagari numerals/letters and Danda punctuation for TTS pronunciation
// without altering, adding, or removing any Hindi words so spoken output matches displayed Hindi text.
function formatTextForHindiSpeech(text: string): string {
  return text
    .replace(/\bAS[-\s]?(\d+)\b/gi, (_m, digits: string) => {
      const spokenDigits = digits
        .split('')
        .map((d) => numberToHindiWords(d))
        .join(' ');
      return `ए एस ${spokenDigits}`;
    })
    .replace(/\bA\b/g, 'ए')
    .replace(/\bB\b/g, 'बी')
    .replace(/\b(\d+)\b/g, (_m, n: string) => numberToHindiWords(n))
    .replace(/।/g, '.');
}

async function synthesizeSpeechBase64(
  text: string,
  language: LanguageCode,
  isSlow = false
): Promise<string | null> {
  const cleanText = text.trim();
  if (!cleanText) return null;

  const spokenInput =
    language === 'hi' ? formatTextForHindiSpeech(cleanText) : cleanText;

  const cacheKey = `${language}:${isSlow ? 'slow' : 'normal'}:${spokenInput}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) return cached;

  // Avoid repeated 1.5s latency when free-tier daily TTS quota is currently exhausted
  if (Date.now() < ttsQuotaCooldownUntil) {
    return null;
  }

  const existingFlight = ttsInFlight.get(cacheKey);
  if (existingFlight) return existingFlight;

  const work = (async () => {
    const ai = getAiClient();
    const stylePrompt =
      language === 'hi'
        ? isSlow
          ? HINDI_SLOW_VOICE_STYLE
          : HINDI_VOICE_STYLE
        : isSlow
          ? ENGLISH_SLOW_VOICE_STYLE
          : ENGLISH_VOICE_STYLE;

    try {
      const ttsResponse = await withRetry(
        () =>
          ai.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: spokenInput,
                    speechMetadata: {
                      style: stylePrompt,
                    },
                  },
                ],
              },
            ],
            config: {
              seed: 108,
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
              },
            },
          }),
        1,
        false
      );

      const base64Audio =
        ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ??
        null;

      if (base64Audio) {
        setTtsCache(cacheKey, base64Audio);
      }
      return base64Audio;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        ttsQuotaCooldownUntil = Date.now() + parseTtsRetryDelayMs(msg);
        return null;
      }
      throw err;
    }
  })();

  ttsInFlight.set(cacheKey, work);
  try {
    return await work;
  } finally {
    ttsInFlight.delete(cacheKey);
  }
}

function detectLanguagePreference(
  text: string,
  fallback: LanguageCode
): LanguageCode {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if (hasDevanagari) return 'hi';
  if (/\b(hindi|हिन्दी|हिंदी)\b/i.test(text)) return 'hi';
  if (/\b(speak\s*(in\s*)?english|in\s*english|english\s*please)\b/i.test(text)) {
    return 'en';
  }

  const hinglishHint =
    /\b(mera|meri|mujhe|kahan|kahaan|kidhar|kaise|batao|bataiye|samajh|nahi|dobara|phir|chahiye|jaana|jana|kamra|madad|kripya|dhanyawad|namaste|khoon|jaanch)\b/i;
  if (hinglishHint.test(text)) return 'hi';

  // If already conversing in Hindi, only switch to English on an unmistakable multi-word English sentence
  const englishWords = text.match(
    /\b(where|what|which|how|please|help|find|collect|report|reports|blood|lab|register|registration|counter|department|doctor|advised|token|floor|room|repeat|understand|confused|staff|desk|cardiology|pediatrics|xray|x-ray|walk|guide|need|want|could|would|should|can|is|are|the|my|me|to|go)\b/gi
  );
  if (fallback === 'hi') {
    if (englishWords && englishWords.length >= 3) {
      return 'en';
    }
    return 'hi';
  }

  if (englishWords && englishWords.length >= 1) return 'en';

  return fallback;
}

function isLikelyMisunderstanding(text: string): boolean {
  const lower = text.normalize('NFC').toLowerCase();
  const patterns = [
    'samajh nahi',
    'samajh mein nahi',
    'nahi samjha',
    'nahi samjhi',
    'nahi aaya',
    'nahi aa raha',
    'aasan',
    'aasaan',
    'saral',
    'dheere',
    'dobara',
    'duubara',
    'phir se',
    'fir se',
    'confused',
    "don't understand",
    'do not understand',
    'not understand',
    'did not understand',
    "didn't understand",
    "couldn't understand",
    'could not understand',
    "didn't get",
    'did not get',
    'repeat',
    'say again',
    'explain again',
    'simpler',
    'simple language',
    'simple words',
    'more simply',
    'slowly',
    'slower',
    'too fast',
    'i am lost',
    "i'm lost",
    'समझ नहीं',
    'समझ में नहीं',
    'समझ ना',
    'समझ न',
    'नहीं समझ',
    'नहीं आया',
    'नहीं आ रहा',
    'पल्ले नहीं',
    'दोबारा',
    'दुबारा',
    'फिर से',
    'आसान भाषा',
    'आसान शब्द',
    'आसान तरह',
    'आसान तरीके',
    'आसान से',
    'आसान करके',
    'सरल भाषा',
    'सरल शब्द',
    'सरल तरह',
    'सरल तरीके',
    'सीधे शब्दों',
    'धीरे बता',
    'धीरे बोल',
    'धीरे से',
    'धीरे-धीरे',
    'धीरे धीरे',
    'भटक',
  ];
  return patterns.some((p) => lower.includes(p));
}

const BLOOD_TEST_EXACT_REGEX =
  /blood\s*(?:test(?:ing|s)?|check(?:up)?|work|sample|exam(?:ination)?)|cbc|hemoglobin|haemoglobin|pathology\s*(?:test|lab)?|खून\s*(?:का|की|के)?\s*(?:जांच|जाँच|जाच|जॉंच|जॉच|जंच|टेस्ट|सैंपल|परीक्षण|परीक्षा|चेक(?:अप)?)|खुन\s*(?:का|की|के)?\s*(?:जांच|जाँच|जाच|टेस्ट|सैंपल|चेक)|रक्त\s*(?:का|की|के)?\s*(?:जांच|जाँच|जाच|टेस्ट|परीक्षण|परीक्षा)|ब्लड\s*(?:का|की|के)?\s*(?:जांच|जाँच|जाच|टेस्ट|सैंपल|चेक(?:अप)?)|khoon\s*(?:ka|ki|ke)?\s*(?:jaanch|janch|test|sample|check)|khun\s*(?:ka|ki|ke)?\s*(?:jaanch|janch|test)|blood\s*(?:ne|ke|ki)\s*(?:jaanch|janch|test)/i;

function mentionsBloodTestConcept(text: string): boolean {
  const lower = text.normalize('NFC').toLowerCase();
  if (BLOOD_TEST_EXACT_REGEX.test(lower)) return true;
  const hasBloodWord =
    /\b(blood|cbc|hemoglobin|haemoglobin|pathology)\b|खून|खुन|रक्त|ब्लड|पैथोलॉजी|हीमोग्लोबिन|सीबीसी|khoon|khun/i.test(
      lower
    );
  const hasTestWord =
    /\b(test(?:ing|s)?|check(?:up|ing)?|sample|lab|pathology|exam(?:ination)?|work)\b|जांच|जाँच|जाच|जॉंच|जॉच|जंच|टेस्ट|सैंपल|परीक्षण|परीक्षा|चेक|चेकअप|निकलवा|निकाल|कराने|करवाने|जांचना|jaanch|janch|checkup/i.test(
      lower
    );
  return hasBloodWord && hasTestWord;
}

// Stage 1 deterministic check: Doctor prescribed a blood test (before registration/token)
function isDoctorAdvisedBloodTest(
  text: string,
  activeToken: string | null,
  tokenProvidedInThisTurn: boolean,
  activeTokenDeptId: string | null
): boolean {
  if (!mentionsBloodTestConcept(text)) return false;

  // If the patient just gave a token in this message or already holds a Pathology Lab token,
  // guide them to the lab rather than sending them back to registration.
  if (tokenProvidedInThisTurn || activeTokenDeptId === 'pathology-lab') {
    return false;
  }

  const lower = text.normalize('NFC').toLowerCase();
  const mentionsDoctorAdvised =
    /doctor|डॉक्टर|advised|suggested|told|prescribed|asked|undergo|बोला|बोली|लिखा|लिखी|कहा|बताया|करवाना|करवानी|कराना|करानी|कराने|करवाने|करने|karwana|karana|likha|bola|kaha/i.test(
      lower
    );

  return mentionsDoctorAdvised || !activeToken;
}

function buildStage1BloodTestResponse(): Omit<ChatApiResponse, 'audioBase64'> {
  const regLoc = getLocationById('registration');
  return {
    replyText: EXACT_HI_BLOOD_TEST_REG_RESPONSE,
    language: 'hi',
    conversationState: 'WAITING_FOR_TOKEN',
    detectedToken: null,
    destinationId: isLocationVerifiedForDirections(regLoc)
      ? 'registration'
      : null,
    didNotUnderstand: false,
    misunderstandingCount: 0,
    needsStaffEscalation: false,
    isMedicalRedirect: false,
    simpleSteps: isLocationVerifiedForDirections(regLoc)
      ? regLoc.simpleStepsHi
      : [],
  };
}

// Hard post-generation guardrail to guarantee Aparna never asks PII/test names or claims to issue tokens
function violatesPrivacyOrRoleBoundary(replyText: string): boolean {
  const forbiddenPatterns = [
    /aadhaar|आधार/i,
    /phone\s*number|mobile\s*number|फ़ोन\s*नंबर|मोबाइल\s*नंबर/i,
    /(tell|share|give|what is)\s*(me\s*)?(your\s*)?(full\s*)?(name|age|address|email|dob|date of birth)/i,
    /अपना\s*(पूरा\s*)?(नाम|पता|उम्र|फ़ोन|मोबाइल|आधार)\s*(बताएं|बताएँ|बताइए|दीजिए|लिखें|लिखिए)/i,
    /(which|what|name of the|tell me the)\s*(blood\s*|lab\s*)?test/i,
    /(कौन\s*सा|कौन-सा|कौन\s*सी|कौन-सी|किस)\s*(टेस्ट|जांच|जाँच)/i,
    /(i have|we have|i've|we've)\s*(created|issued|generated|prepared|booked|registered)\s*(your\s*)?(sample\s*)?(token|registration)/i,
    /(आपका|नया)\s*टोकन\s*(बना\s*दिया|तैयार\s*है|जारी\s*कर\s*दिया)/i,
    /i\s*(can|will|'ll)\s*register\s*(you|your)/i,
    /मैं\s*आपका\s*(रजिस्ट्रेशन|पंजीकरण)\s*कर\s*(दूँगी|रही\s*हूँ|सकती\s*हूँ)/i,
  ];
  return forbiddenPatterns.some((re) => re.test(replyText));
}

// Deterministic check for departments/facilities that do NOT exist in HOSPITAL_LOCATIONS
function isUnverifiedDestinationQuery(text: string): boolean {
  const lower = text.toLowerCase();
  // Do not hijack verified location queries or blood-test queries
  if (mentionsBloodTestConcept(text)) return false;

  const mentionsVerified =
    /registration|रजिस्ट्रेशन|पंजीकरण|general\s*(medicine\s*)?opd|जनरल\s*ओपीडी|pathology|blood\s*test|blood\s*lab|खून|रक्त|ब्लड|पैथोलॉजी|radiology|x-?ray|ultrasound|एक्स-?रे|अल्ट्रासाउंड|report|रिपोर्ट|pediatrics|child\s*care|बाल\s*रोग|बच्चों|cardiology|ecg|हृदय\s*रोग|ईसीजी|sahayata|help\s*desk|सहायता\s*डेस्क/i.test(
      lower
    );
  if (mentionsVerified) return false;

  return /\b(dental|dentist|eye|ophthalmology|ent|ear|nose|throat|orthopedic|ortho|bone|dermatology|skin|gynecology|gynae|maternity|neurology|urology|oncology|surgery|surgical|psychiatry|mri|ct\s*scan|ct-scan|emergency|casualty|icu|ward|billing|cash\s*counter|canteen|cafeteria|washroom|toilet|restroom|bathroom|parking|ambulance|pharmacy|medical\s*store|chemist)\b|दाँत|दंत|आँख|नेत्र|कान|नाक|गला|हड्डी|चर्म|त्वचा|स्त्री\s*रोग|प्रसूति|एमआरआई|सीटी\s*स्कैन|इमरजेंसी|आपातकालीन|वार्ड|बिलिंग|कैश\s*काउंटर|कैंटीन|शौचालय|टॉयलेट|पार्किंग|दवा\s*की\s*दुकान|मेडिकल\s*स्टोर|फार्मेसी\s*कहाँ/i.test(
    lower
  );
}

// Verify that replyText never invents room/counter numbers, floor numbers, or floor line colours
function containsUnverifiedDirections(
  replyText: string,
  destinationId: string | null,
  activeTokenInfo: SamplePatientToken | null
): boolean {
  const lower = replyText.toLowerCase();

  // 1. Disallow floor-line colours that do not exist anywhere in the hospital
  const inventedColorLines =
    /\b(red|orange|purple|violet|pink|black|brown|white|grey|gray)\s*(floor\s*)?line|लाल\s*लाइन|नारंगी\s*लाइन|बैंगनी\s*लाइन|गुलाबी\s*लाइन|काली\s*लाइन|सफ़ेद\s*लाइन|भूरे?\s*लाइन/i;
  if (inventedColorLines.test(lower)) return true;

  // 2. Disallow non-existent floor levels
  if (
    /\b(3rd|third|4th|fourth|5th|basement)\s*floor\b|तीसरी\s*मंज़िल|चौथी\s*मंज़िल|बेसमेंट/i.test(
      lower
    )
  ) {
    return true;
  }

  const allowedIds = new Set<string>();
  if (destinationId) allowedIds.add(destinationId);
  if (activeTokenInfo?.departmentId) allowedIds.add(activeTokenInfo.departmentId);
  if (activeTokenInfo?.nextStopId) allowedIds.add(activeTokenInfo.nextStopId);

  const allowedRooms = new Set<string>();
  const allowedCounters = new Set<string>();
  const allowedColors = new Set<string>();
  const allowedFloors = new Set<number>();

  for (const id of allowedIds) {
    const loc = getLocationById(id);
    if (!loc) continue;
    allowedFloors.add(loc.floor);
    allowedColors.add(loc.floorLineColor);
    const roomMatches = loc.room.match(/\d+/g) ?? [];
    if (loc.room.toLowerCase().includes('counter')) {
      roomMatches.forEach((n) => allowedCounters.add(n));
    } else if (loc.room.toLowerCase().includes('room')) {
      roomMatches.forEach((n) => allowedRooms.add(n));
    }
  }

  // 3. Check room numbers mentioned in reply
  const roomNumberRegex = /(?:room|कमरा)\s*(?:no\.?|number|नंबर)?\s*(\d{1,4})/gi;
  for (const match of replyText.matchAll(roomNumberRegex)) {
    if (!allowedRooms.has(match[1])) return true;
  }

  // 4. Check counter numbers mentioned in reply
  const counterNumberRegex =
    /(?:counter|काउंटर)\s*(?:no\.?|number|नंबर)?\s*(\d{1,2})/gi;
  for (const match of replyText.matchAll(counterNumberRegex)) {
    if (!allowedCounters.has(match[1])) return true;
  }

  // 5. Check floor-line colour mismatches against allowed destination(s)
  if (allowedIds.size > 0) {
    if (
      (/\bblue\s*line\b|नीली\s*(?:\(ब्लू\)\s*)?लाइन/i.test(lower) &&
        !allowedColors.has('blue')) ||
      (/\bgreen\s*line\b|हरी\s*(?:\(ग्रीन\)\s*)?लाइन/i.test(lower) &&
        !allowedColors.has('green')) ||
      (/\byellow\s*line\b|पीली\s*(?:\(येलो\)\s*)?लाइन/i.test(lower) &&
        !allowedColors.has('amber')) ||
      (/\bteal\s*line\b|नीली-हरी|टील\s*लाइन/i.test(lower) &&
        !allowedColors.has('teal'))
    ) {
      return true;
    }
  }

  // 6. Check upper floor mentions when allowed destination(s) are strictly Ground Floor
  if (allowedFloors.size > 0) {
    if (
      (/\b1st\s*floor\b|पहली\s*मंज़िल/i.test(lower) && !allowedFloors.has(1)) ||
      (/\b2nd\s*floor\b|दूसरी\s*मंज़िल/i.test(lower) && !allowedFloors.has(2))
    ) {
      return true;
    }
  }

  return false;
}

function didPatientClaimRegistrationDone(text: string): boolean {
  const lower = text.toLowerCase();
  if (
    /(?:रजिस्ट्रेशन|पंजीकरण|registration)\s*(?:अभी\s*)?(?:नहीं|नही|not)\s*(?:हुआ|हुई|करवाया|करवाई|कराया|किया|done|complete|completed)/i.test(
      lower
    ) ||
    /(?:not\s*(?:yet\s*)?(?:done|completed|registered)|haven't\s*registered|have\s*not\s*registered|did\s*not\s*register|didn't\s*register)/i.test(
      lower
    )
  ) {
    return false;
  }
  return (
    /(रजिस्ट्रेशन|पंजीकरण|registration)\s*(करवा\s*लिया|करवा\s*चुकी|करवा\s*चुका|करा\s*लिया|करा\s*चुकी|करा\s*चुका|कर\s*चुकी|कर\s*चुका|हो\s*गया|हो\s*गई|हो\s*चुक[ाी]|पूरा\s*हो\s*गया|पूर्ण\s*हो\s*गया|कर\s*दिया|किया\s*है|ho\s*gaya|ho\s*gayi|karwa\s*liya|karwa\s*chuki|karwa\s*chuka|kar\s*liya|complete|completed|done|finished)/i.test(
      lower
    ) ||
    /(करवा\s*लिया|करवा\s*चुकी|करवा\s*चुका|करा\s*लिया|हो\s*गया|done|completed|finished)\s*(है\s*)?(रजिस्ट्रेशन|पंजीकरण|registration)/i.test(
      lower
    ) ||
    /(i\s*(have\s*)?(completed|finished|done|did|got)\s*(my\s*)?registration|registration\s*(is\s*)?(done|complete|completed|finished)|i\s*(am\s*)?registered|already\s*registered)/i.test(
      lower
    )
  );
}

function didPatientMentionRegistrationNumber(text: string): boolean {
  const normalized = toAsciiNumerals(text);
  return (
    /(?:registration|reg\.?|रजिस्ट्रेशन|पंजीकरण)\s*(?:no\.?|number|id|नंबर|संख्या)/i.test(
      normalized
    ) ||
    /\bREG[-\s]?\d+\b/i.test(normalized) ||
    /\d{2,6}\s*(?:is\s*(?:my|the)?\s*)?(?:registration|reg\.?|रजिस्ट्रेशन|पंजीकरण)/i.test(
      normalized
    )
  );
}

function isAparnaWaitingForToken(history: ChatTurn[]): boolean {
  if (!Array.isArray(history) || history.length === 0) return false;
  const lastAparnaTurn = [...history]
    .reverse()
    .find((t) => t.sender === 'aparna');
  if (!lastAparnaTurn) return false;
  return (
    !lastAparnaTurn.destinationId &&
    (lastAparnaTurn.text.includes('टोकन नंबर बताइए') ||
      lastAparnaTurn.text.includes('token number'))
  );
}

function isPureGreeting(text: string): boolean {
  return /^(namaste|namaskar|hello|hi|hey|good\s*(morning|afternoon|evening)|नमस्ते|नमस्कार|प्रणाम)[!.\s]*$/i.test(
    text.trim()
  );
}

function isBloodTestContextInHistory(history: ChatTurn[]): boolean {
  if (!Array.isArray(history)) return false;
  return history.some((t) => mentionsBloodTestConcept(t.text));
}

// Deterministic medical/clinical boundary check so clinical advice never slips through
function isMedicalAdviceQuery(text: string): boolean {
  const lower = text.normalize('NFC').toLowerCase();

  // Do not treat pharmacy / medical store location questions as asking for medication advice
  const isAskingPharmacyLocation =
    /(?:दवा\s*(?:की)?\s*दुकान|मेडिकल\s*स्टोर|फार्मेसी|pharmacy|medical\s*store|chemist).*(?:कहाँ|कहां|किधर|रास्ता|where|location|floor)/i.test(
      lower
    ) ||
    /(?:where\s*(?:is|are)|find).*(?:pharmacy|medical\s*store|chemist)/i.test(
      lower
    );
  if (isAskingPharmacyLocation) return false;

  const asksMedicineOrPrescription =
    /\b(medicine|medicines|medication|medications|tablet|tablets|pill|pills|syrup|capsule|capsules|antibiotic|painkiller|paracetamol|crocin|dose|dosage|prescribe|prescription)\b|दवा|दवाई|दवाइयाँ|दवाइयों|दवाइयां|गोली|टेबलेट|सिरप|कैप्सूल|खुराक/i.test(
      lower
    );

  const asksDiagnosis =
    /\b(diagnos\w*|what\s*disease|which\s*disease|what\s*condition|what\s*do\s*i\s*have|what(?:'s|\s+is)\s*wrong\s*with\s*me|symptoms?|which\s*test\s*should|what\s*test\s*should|recommend.*test)\b|(?:क्या|कौन\s*सी|कौन-सी|किस)\s*(?:बीमारी|रोग)|क्या\s*हुआ\s*है|लक्षण|डायग्नोस|कौन\s*(?:सा|सी)\s*(?:जांच|जाँच|टेस्ट)/i.test(
      lower
    );

  const asksTreatmentAdvice =
    /\b(treatment|cure|remedy|remedies|how\s*to\s*treat|how\s*to\s*cure|what\s*(?:medicine\s*)?should\s*i\s*take|medical\s*advice|clinical\s*advice)\b|इलाज|उपचार|नुस्खा|घरेलू\s*उपाय|मेडिकल\s*सलाह|चिकित्सीय\s*सलाह|(?:क्या|कौन\s*सी)\s*(?:लूँ|लू|लेना\s*चाहिए|खाऊँ|खाना\s*चाहिए)/i.test(
      lower
    );

  if (asksMedicineOrPrescription || asksDiagnosis || asksTreatmentAdvice) {
    return true;
  }

  // If the patient describes symptoms without asking where a hospital location/department is
  const mentionsSymptoms =
    /\b(fever|cough|cold|headache|chest\s*pain|stomach\s*pain|body\s*ache|pain|vomiting|diarrhea|dizziness|infection)\b|बुखार|खांसी|खाँसी|जुकाम|सर्दी|सिर\s*दर्द|पेट\s*दर्द|सीने\s*में\s*दर्द|दर्द|उल्टी|दस्त|चक्कर/i.test(
      lower
    );
  const asksLocationOrNavigation =
    /कहाँ|कहां|किधर|रास्ता|where|which\s*(?:room|floor|block|opd|department)|रजिस्ट्रेशन|टोकन|ओपीडी|कार्डियोलॉजी|पैथोलॉजी|लैब|help\s*desk|हेल्प\s*डेस्क/i.test(
      lower
    );

  return mentionsSymptoms && !asksLocationOrNavigation;
}

// Deterministic verified destination matcher using ONLY HOSPITAL_LOCATIONS IDs
function classifyVerifiedDestinationDeterministically(
  text: string,
  activeTokenInfo: SamplePatientToken | null,
  history: ChatTurn[] = []
): { destinationId: string; isMedicalRedirect: boolean } | null {
  const lower = text.toLowerCase();

  if (isMedicalAdviceQuery(text)) {
    return { destinationId: 'general-opd', isMedicalRedirect: true };
  }

  // Explicitly asks for a specific verified department/counter
  if (
    /registration|register|रजिस्ट्रेशन|पंजीकरण|counter\s*1|counter\s*2|काउंटर\s*1|काउंटर\s*2/i.test(
      lower
    )
  ) {
    return { destinationId: 'registration', isMedicalRedirect: false };
  }
  if (
    /report|reports|रिपोर्ट|counter\s*4|काउंटर\s*4/i.test(lower)
  ) {
    return { destinationId: 'report-counter', isMedicalRedirect: false };
  }
  if (
    mentionsBloodTestConcept(text) ||
    /pathology|blood\s*lab|blood\s*collection|sample\s*lab|पैथोलॉजी|room\s*114|कमरा\s*(?:नंबर\s*)?114/i.test(
      lower
    )
  ) {
    return { destinationId: 'pathology-lab', isMedicalRedirect: false };
  }
  if (
    /radiology|x-?ray|ultrasound|scan|एक्स-?रे|अल्ट्रासाउंड|रेडियोलॉजी|room\s*118|कमरा\s*(?:नंबर\s*)?118/i.test(
      lower
    )
  ) {
    return { destinationId: 'radiology', isMedicalRedirect: false };
  }
  if (
    /pediatrics|child\s*care|children|बाल\s*रोग|बच्चों|room\s*105|कमरा\s*(?:नंबर\s*)?105/i.test(
      lower
    )
  ) {
    return { destinationId: 'pediatrics-opd', isMedicalRedirect: false };
  }
  if (
    /cardiology|heart|ecg|हृदय\s*रोग|दिल\s*(के|का|की)|कार्डियोलॉजी|ईसीजी|room\s*204|कमरा\s*(?:नंबर\s*)?204/i.test(
      lower
    )
  ) {
    return { destinationId: 'cardiology-opd', isMedicalRedirect: false };
  }
  if (
    /general\s*(medicine\s*)?opd|जनरल\s*(मेडिसिन\s*)?ओपीडी|room\s*102|कमरा\s*(?:नंबर\s*)?102|डॉक्टर\s*(को\s*दिखाना|से\s*मिलना)|see\s*a\s*doctor|consult\s*(?:a\s*)?doctor/i.test(
      lower
    )
  ) {
    return { destinationId: 'general-opd', isMedicalRedirect: false };
  }
  if (
    /sahayata|help\s*desk|staff|escort|mitra|सहायता\s*डेस्क|हेल्प\s*डेस्क|स्टाफ/i.test(
      lower
    )
  ) {
    return { destinationId: 'sahayata-desk', isMedicalRedirect: false };
  }
  if (
    /(where|next\s*stop|current\s*stop|guide\s*me|कहाँ|कहां|किधर|रास्ता|आगे)/i.test(
      lower
    )
  ) {
    if (activeTokenInfo) {
      const isAskingNext =
        /next|after|बाद्|अगला|अगले|इसके\s*बाद/i.test(lower) &&
        activeTokenInfo.nextStopId;
      return {
        destinationId: isAskingNext
          ? activeTokenInfo.nextStopId
          : activeTokenInfo.departmentId,
        isMedicalRedirect: false,
      };
    }
    if (
      isBloodTestContextInHistory(history) ||
      inferPreviousDestinationId(history) === 'pathology-lab'
    ) {
      const isAskingNext = /next|after|बाद्|अगला|अगले|इसके\s*बाद/i.test(lower);
      return {
        destinationId: isAskingNext ? 'report-counter' : 'pathology-lab',
        isMedicalRedirect: false,
      };
    }
  }

  return null;
}

function resolveCurrentConversationState(
  rawState: unknown,
  activeToken: string | null,
  history: ChatTurn[]
): ConversationState {
  if (activeToken && activeToken.trim()) {
    return 'REGISTERED_WITH_TOKEN';
  }
  if (rawState === 'WAITING_FOR_TOKEN') {
    return 'WAITING_FOR_TOKEN';
  }
  if (rawState === 'NOT_REGISTERED') {
    return 'NOT_REGISTERED';
  }
  if (isAparnaWaitingForToken(history)) {
    return 'WAITING_FOR_TOKEN';
  }
  return 'NOT_REGISTERED';
}

function inferPreviousDestinationId(history: ChatTurn[]): string | null {
  if (!Array.isArray(history)) return null;
  const prev = [...history]
    .reverse()
    .find((t) => t.sender === 'aparna' && Boolean(t.destinationId));
  return prev?.destinationId ?? null;
}

function buildClassifierSystemInstruction(params: {
  language: LanguageCode;
  activeTokenInfo: SamplePatientToken | null;
  activeTokenRaw: string | null;
  misunderstandingCount: number;
}): string {
  const { language, activeTokenInfo, activeTokenRaw, misunderstandingCount } =
    params;

  const validDestinations = HOSPITAL_LOCATIONS.map(
    (loc) => `- "${loc.id}": ${loc.nameEn} (${loc.nameHi})`
  ).join('\n');

  const tokenContext = activeTokenInfo
    ? `Active Token: ${activeTokenInfo.token}, current departmentId="${activeTokenInfo.departmentId}", nextStopId="${activeTokenInfo.nextStopId}".`
    : activeTokenRaw
      ? `Active Token: ${activeTokenRaw} (unlisted custom token).`
      : 'No token provided.';

  return `You are a strict hospital navigation intent classifier for ${HOSPITAL_NAME_EN}.
DO NOT invent, write, or generate any hospital directions, landmarks, rooms, or reply text.

Classify the patient message into ONLY these fields:
1. "language": "${language}" (or switch to "hi" / "en" only if patient clearly writes in that language).
2. "destinationId": choose ONE exact ID from this verified list, OR "unverified" if the requested place/department/facility is NOT in this list:
${validDestinations}
- "unverified": use ONLY when the requested department, room, counter, test, or facility is NOT listed above (e.g., dental, eye, orthopedic, MRI, CT, washroom, canteen, billing, pharmacy destination, etc.). If the patient says a doctor advised a blood test / pathology test / lab test, ALWAYS choose "pathology-lab" (never "unverified" or "sahayata-desk").
3. "didNotUnderstand": true if the patient did not understand previous directions or wants them repeated/simplified.
4. "needsStaffEscalation": true if misunderstandingCount=${misunderstandingCount} >= 2 or patient explicitly requests staff escort.
5. "isMedicalRedirect": true ONLY if patient asks you which medicine to take, asks for a diagnosis, asks for medical treatment advice, or asks which test to take (never set true when the doctor has already advised a blood test).

${tokenContext}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Hospital Directory & Sample Fictional Tokens endpoint
  app.get('/api/hospital-data', (_req, res) => {
    res.json({
      hospitalNameEn: HOSPITAL_NAME_EN,
      hospitalNameHi: HOSPITAL_NAME_HI,
      locations: HOSPITAL_LOCATIONS,
      sampleTokens: SAMPLE_PATIENT_TOKENS,
      staff: HOSPITAL_STAFF,
      greetings: {
        hi: EXACT_HI_GREETING,
        en: EXACT_EN_GREETING,
      },
    });
  });

  // Conversational Navigation Endpoint (Strict 3-State Machine + Verified Data Only)
  app.post('/api/chat', async (req, res) => {
    try {
      const {
        message = '',
        language = 'hi',
        history = [],
        activeToken = null,
        conversationState: incomingState,
        misunderstandingCount = 0,
        forceSimplify = false,
        includeAudio = true,
      } = req.body as {
        message?: string;
        language?: LanguageCode;
        history?: ChatTurn[];
        activeToken?: string | null;
        conversationState?: ConversationState;
        misunderstandingCount?: number;
        forceSimplify?: boolean;
        includeAudio?: boolean;
      };

      const trimmedMessage = String(message).normalize('NFC').trim();
      if (!trimmedMessage && !forceSimplify) {
        return res.status(400).json({ error: 'Message is required.' });
      }

      const effectiveLanguage = forceSimplify
        ? language
        : detectLanguagePreference(trimmedMessage, language);

      const currentState = resolveCurrentConversationState(
        incomingState,
        activeToken,
        history
      );

      // Extract ONLY a confirmed hospital-issued token (never a registration/room/counter number)
      const {
        tokenCode: turnTokenCode,
        sampleToken: turnSampleToken,
        singleDigitAttempt,
      } = extractConfirmedTokenFromText(
        trimmedMessage,
        currentState === 'WAITING_FOR_TOKEN'
      );

      const tokenProvidedInThisTurn = Boolean(turnTokenCode);
      const historyToken =
        incomingState !== 'NOT_REGISTERED' && Array.isArray(history)
          ? ([...history].reverse().find((t) => Boolean(t.detectedToken))
              ?.detectedToken ?? null)
          : null;
      const resolvedTokenCode = tokenProvidedInThisTurn
        ? turnTokenCode
        : activeToken?.trim()
          ? activeToken.trim()
          : historyToken;

      const activeTokenInfo =
        turnSampleToken ??
        (resolvedTokenCode
          ? SAMPLE_PATIENT_TOKENS.find((t) => t.token === resolvedTokenCode) ??
            null
          : null);

      const explicitConfusion =
        Boolean(forceSimplify) || isLikelyMisunderstanding(trimmedMessage);
      const nextMisunderstandingCandidate = explicitConfusion
        ? Number(misunderstandingCount) + 1
        : 0;

      const registrationDoneClaimed =
        didPatientClaimRegistrationDone(trimmedMessage);
      const registrationNumberGiven =
        didPatientMentionRegistrationNumber(trimmedMessage);

      const respondWith = async (
        payloadWithoutAudio: Omit<ChatApiResponse, 'audioBase64'>
      ) => {
        let audioBase64: string | null = null;
        if (includeAudio) {
          const isSlowSpeech = Boolean(
            payloadWithoutAudio.didNotUnderstand &&
              !payloadWithoutAudio.needsStaffEscalation
          );
          try {
            audioBase64 = await synthesizeSpeechBase64(
              payloadWithoutAudio.replyText,
              payloadWithoutAudio.language,
              isSlowSpeech
            );
          } catch (ttsErr) {
            console.warn('[/api/chat TTS warning]', ttsErr);
          }
        }
        return res.json({
          ...payloadWithoutAudio,
          audioBase64,
        } satisfies ChatApiResponse);
      };

      const helpDeskLoc = getLocationById('sahayata-desk');
      const unverifiedFallbackSteps = (lang: LanguageCode) =>
        isLocationVerifiedForDirections(helpDeskLoc)
          ? lang === 'hi'
            ? helpDeskLoc.simpleStepsHi
            : helpDeskLoc.simpleStepsEn
          : [];

      // 1. Two unsuccessful comprehension attempts -> Escalate immediately to Hospital Staff
      if (nextMisunderstandingCandidate >= 2) {
        if (isLocationVerifiedForDirections(helpDeskLoc)) {
          return await respondWith({
            replyText: buildVerifiedDirectionReply(
              helpDeskLoc,
              effectiveLanguage,
              activeTokenInfo,
              { isStaffEscalation: true }
            ),
            language: effectiveLanguage,
            conversationState: currentState,
            detectedToken: resolvedTokenCode,
            destinationId: 'sahayata-desk',
            didNotUnderstand: true,
            misunderstandingCount: nextMisunderstandingCandidate,
            needsStaffEscalation: true,
            isMedicalRedirect: false,
            simpleSteps:
              effectiveLanguage === 'hi'
                ? helpDeskLoc.simpleStepsHi
                : helpDeskLoc.simpleStepsEn,
          });
        }
        return await respondWith({
          replyText:
            effectiveLanguage === 'hi'
              ? EXACT_HI_UNVERIFIED_HELP_DESK_RESPONSE
              : EXACT_EN_UNVERIFIED_HELP_DESK_RESPONSE,
          language: effectiveLanguage,
          conversationState: currentState,
          detectedToken: resolvedTokenCode,
          destinationId: 'sahayata-desk',
          didNotUnderstand: true,
          misunderstandingCount: nextMisunderstandingCandidate,
          needsStaffEscalation: true,
          isMedicalRedirect: false,
          simpleSteps: [],
        });
      }

      // 2. Medical-boundary rule: never recommend medicines, diagnose conditions, or suggest treatment
      if (
        !forceSimplify &&
        !explicitConfusion &&
        isMedicalAdviceQuery(trimmedMessage)
      ) {
        return await respondWith({
          replyText:
            effectiveLanguage === 'hi'
              ? EXACT_HI_MEDICAL_BOUNDARY_RESPONSE
              : EXACT_EN_MEDICAL_BOUNDARY_RESPONSE,
          language: effectiveLanguage,
          conversationState: currentState,
          detectedToken: resolvedTokenCode,
          destinationId: null,
          didNotUnderstand: false,
          misunderstandingCount: 0,
          needsStaffEscalation: false,
          isMedicalRedirect: true,
          simpleSteps: [],
        });
      }

      // Stage 1 (predefined deterministic response, zero LLM involvement):
      // Doctor prescribed a blood test (NOT_REGISTERED or WAITING_FOR_TOKEN without token/reg-done claim)
      if (
        !forceSimplify &&
        !tokenProvidedInThisTurn &&
        !registrationDoneClaimed &&
        !registrationNumberGiven &&
        currentState !== 'REGISTERED_WITH_TOKEN' &&
        isDoctorAdvisedBloodTest(
          trimmedMessage,
          resolvedTokenCode,
          tokenProvidedInThisTurn,
          activeTokenInfo?.departmentId ?? null
        )
      ) {
        return await respondWith(buildStage1BloodTestResponse());
      }

      // 3. Explicit state transition gate:
      // Do NOT move to REGISTERED_WITH_TOKEN until registration is confirmed AND token is provided.
      if (!tokenProvidedInThisTurn && currentState !== 'REGISTERED_WITH_TOKEN') {
        // Patient attempted to state a token value that could not be parsed/validated -> explain why politely
        if (
          !registrationNumberGiven &&
          hasUnrecognizedTokenAttempt(trimmedMessage, Boolean(singleDigitAttempt))
        ) {
          const clarificationReply = singleDigitAttempt
            ? effectiveLanguage === 'hi'
              ? 'माफ़ कीजिए, आपका टोकन नंबर अधूरा लग रहा है क्योंकि मुझे केवल एक ही अंक सुनाई दिया। कृपया अपना पूरा टोकन नंबर (जैसे 1234 या AS-208) साफ-साफ दोबारा बताइए।'
              : 'Sorry, your token number sounded incomplete because I only heard a single digit. Please repeat your full hospital token number (for example, 1234 or AS-208) clearly.'
            : effectiveLanguage === 'hi'
              ? 'माफ़ कीजिए, मैं आपका टोकन नंबर स्पष्ट रूप से समझ नहीं पाई क्योंकि उसमें सही अंक या कोड नहीं मिल सके। कृपया अपना टोकन नंबर साफ और अंकों में (जैसे 1234 या AS-208) दोबारा बताइए।'
              : 'Sorry, I could not recognize a valid token number because the token digits or code were not clear. Please share your hospital-issued token digits clearly (for example, 1234 or AS-208).';

          return await respondWith({
            replyText: clarificationReply,
            language: effectiveLanguage,
            conversationState: 'WAITING_FOR_TOKEN',
            detectedToken: null,
            destinationId: null,
            didNotUnderstand: false,
            misunderstandingCount: 0,
            needsStaffEscalation: false,
            isMedicalRedirect: false,
            simpleSteps: [],
          });
        }

        // Registration number supplied OR registration claimed complete without a token
        if (registrationNumberGiven || registrationDoneClaimed) {
          const replyText = registrationNumberGiven
            ? effectiveLanguage === 'hi'
              ? 'धन्यवाद, लेकिन रजिस्ट्रेशन नंबर टोकन नंबर नहीं होता है। कृपया अस्पताल काउंटर से मिला अपना टोकन नंबर बताइए। टोकन नंबर की पुष्टि होने के बाद ही मैं आपको आगे का रास्ता बता पाऊँगी।'
              : 'Thank you, but a registration number is not a hospital token number. Please share and confirm your hospital-issued token number first—I can only provide directions once your token number is confirmed.'
            : effectiveLanguage === 'hi'
              ? 'बहुत अच्छा। कृपया अस्पताल काउंटर से मिला अपना टोकन नंबर बताइए। टोकन नंबर मिलने और पुष्टि होने के बाद ही मैं आपको आगे की जगह और रास्ता बता पाऊँगी।'
              : 'Great. Please share your hospital-issued token number first. I can guide you to the right location and route only after your token number is confirmed.';

          return await respondWith({
            replyText,
            language: effectiveLanguage,
            conversationState: 'WAITING_FOR_TOKEN',
            detectedToken: null,
            destinationId: null,
            didNotUnderstand: false,
            misunderstandingCount: 0,
            needsStaffEscalation: false,
            isMedicalRedirect: false,
            simpleSteps: [],
          });
        }

        // If already in WAITING_FOR_TOKEN and no token was given:
        if (currentState === 'WAITING_FOR_TOKEN') {
          // Allow simplifying/asking about Registration Counter itself while waiting for token,
          // or unverified fallback if asking an unlisted facility; otherwise strictly ask for token.
          if (isUnverifiedDestinationQuery(trimmedMessage)) {
            return await respondWith({
              replyText:
                effectiveLanguage === 'hi'
                  ? EXACT_HI_UNVERIFIED_HELP_DESK_RESPONSE
                  : EXACT_EN_UNVERIFIED_HELP_DESK_RESPONSE,
              language: effectiveLanguage,
              conversationState: 'WAITING_FOR_TOKEN',
              detectedToken: null,
              destinationId: 'sahayata-desk',
              didNotUnderstand: false,
              misunderstandingCount: 0,
              needsStaffEscalation: false,
              isMedicalRedirect: false,
              simpleSteps: unverifiedFallbackSteps(effectiveLanguage),
            });
          }

          const asksAboutRegCounter =
            /registration|रजिस्ट्रेशन|पंजीकरण|counter\s*1|counter\s*2|काउंटर\s*1|काउंटर\s*2/i.test(
              trimmedMessage
            );
          if (
            asksAboutRegCounter ||
            (explicitConfusion &&
              inferPreviousDestinationId(history) === 'registration')
          ) {
            const regLoc = getLocationById('registration');
            if (isLocationVerifiedForDirections(regLoc)) {
              return await respondWith({
                replyText: buildVerifiedDirectionReply(
                  regLoc,
                  effectiveLanguage,
                  null,
                  { isSimplifiedRepeat: explicitConfusion }
                ),
                language: effectiveLanguage,
                conversationState: 'WAITING_FOR_TOKEN',
                detectedToken: null,
                destinationId: 'registration',
                didNotUnderstand: explicitConfusion,
                misunderstandingCount: explicitConfusion
                  ? nextMisunderstandingCandidate
                  : 0,
                needsStaffEscalation: false,
                isMedicalRedirect: false,
                simpleSteps:
                  effectiveLanguage === 'hi'
                    ? regLoc.simpleStepsHi
                    : regLoc.simpleStepsEn,
              });
            }
          }

          const promptTokenReply =
            effectiveLanguage === 'hi'
              ? 'कृपया पहले अस्पताल काउंटर से मिला अपना टोकन नंबर बताइए। टोकन नंबर की पुष्टि होने के बाद ही मैं आपको आगे का रास्ता बता पाऊँगी।'
              : 'Please share your hospital-issued token number first. I can guide you to the right department and route only after your token number is confirmed.';

          return await respondWith({
            replyText: promptTokenReply,
            language: effectiveLanguage,
            conversationState: 'WAITING_FOR_TOKEN',
            detectedToken: null,
            destinationId: null,
            didNotUnderstand: false,
            misunderstandingCount: 0,
            needsStaffEscalation: false,
            isMedicalRedirect: false,
            simpleSteps: [],
          });
        }
      }

      // 4. Pure greeting -> exact approved greeting
      if (!forceSimplify && isPureGreeting(trimmedMessage)) {
        return await respondWith({
          replyText:
            effectiveLanguage === 'hi' ? EXACT_HI_GREETING : EXACT_EN_GREETING,
          language: effectiveLanguage,
          conversationState: currentState,
          detectedToken: resolvedTokenCode,
          destinationId: null,
          didNotUnderstand: false,
          misunderstandingCount: 0,
          needsStaffEscalation: false,
          isMedicalRedirect: false,
          simpleSteps: [],
        });
      }

      // If a valid token was provided in this turn or already active, state is REGISTERED_WITH_TOKEN
      const nextConversationState: ConversationState = tokenProvidedInThisTurn
        ? 'REGISTERED_WITH_TOKEN'
        : currentState;

      // 5. Confirmed token provided in this turn -> deterministic lookup from verified HOSPITAL_LOCATIONS
      const asksAboutDifferentStep =
        /report|रिपोर्ट|completed|already\s*done|दे\s*दिया|cardiology|pediatrics|x-?ray|radiology|general\s*opd|हृदय|बाल\s*रोग|एक्स-?रे/i.test(
          trimmedMessage
        );
      if (
        !forceSimplify &&
        tokenProvidedInThisTurn &&
        !asksAboutDifferentStep
      ) {
        const targetId = activeTokenInfo
          ? activeTokenInfo.departmentId
          : (currentState === 'WAITING_FOR_TOKEN' &&
                isBloodTestContextInHistory(history)) ||
              mentionsBloodTestConcept(trimmedMessage) ||
              registrationDoneClaimed
            ? 'pathology-lab'
            : null;
        const verifiedTarget = targetId ? getLocationById(targetId) : null;

        if (isLocationVerifiedForDirections(verifiedTarget)) {
          return await respondWith({
            replyText: buildVerifiedDirectionReply(
              verifiedTarget,
              effectiveLanguage,
              activeTokenInfo,
              { acknowledgedTokenCode: resolvedTokenCode }
            ),
            language: effectiveLanguage,
            conversationState: 'REGISTERED_WITH_TOKEN',
            detectedToken: resolvedTokenCode,
            destinationId: verifiedTarget.id,
            didNotUnderstand: false,
            misunderstandingCount: 0,
            needsStaffEscalation: false,
            isMedicalRedirect: false,
            simpleSteps:
              effectiveLanguage === 'hi'
                ? verifiedTarget.simpleStepsHi
                : verifiedTarget.simpleStepsEn,
          });
        }

        // Token provided & acknowledged, but verified location/route directions are unavailable -> clearly state unconfirmed & direct to Help Desk
        return await respondWith({
          replyText: buildUnverifiedLocationReply({
            language: effectiveLanguage,
            acknowledgedTokenCode: resolvedTokenCode,
            locationNameHi: verifiedTarget?.nameHi,
            locationNameEn: verifiedTarget?.nameEn,
          }),
          language: effectiveLanguage,
          conversationState: 'REGISTERED_WITH_TOKEN',
          detectedToken: resolvedTokenCode,
          destinationId: 'sahayata-desk',
          didNotUnderstand: false,
          misunderstandingCount: 0,
          needsStaffEscalation: false,
          isMedicalRedirect: false,
          simpleSteps: unverifiedFallbackSteps(effectiveLanguage),
        });
      }

      // 6. Unverified department / facility -> exact approved fallback
      if (!forceSimplify && isUnverifiedDestinationQuery(trimmedMessage)) {
        return await respondWith({
          replyText:
            effectiveLanguage === 'hi'
              ? EXACT_HI_UNVERIFIED_HELP_DESK_RESPONSE
              : EXACT_EN_UNVERIFIED_HELP_DESK_RESPONSE,
          language: effectiveLanguage,
          conversationState: nextConversationState,
          detectedToken: resolvedTokenCode,
          destinationId: 'sahayata-desk',
          didNotUnderstand: false,
          misunderstandingCount: 0,
          needsStaffEscalation: false,
          isMedicalRedirect: false,
          simpleSteps: unverifiedFallbackSteps(effectiveLanguage),
        });
      }

      // 7. Simplification attempt #1 -> repeat verified steps of previous destination in slower, simpler everyday language
      if (explicitConfusion) {
        const prevDestId =
          inferPreviousDestinationId(history) ??
          activeTokenInfo?.departmentId ??
          (nextConversationState === 'REGISTERED_WITH_TOKEN' &&
          (isBloodTestContextInHistory(history) ||
            mentionsBloodTestConcept(trimmedMessage))
            ? 'pathology-lab'
            : 'registration');
        const prevLoc = getLocationById(prevDestId);
        if (isLocationVerifiedForDirections(prevLoc)) {
          return await respondWith({
            replyText: buildVerifiedDirectionReply(
              prevLoc,
              effectiveLanguage,
              activeTokenInfo,
              { isSimplifiedRepeat: true }
            ),
            language: effectiveLanguage,
            conversationState: nextConversationState,
            detectedToken: resolvedTokenCode,
            destinationId: prevLoc.id,
            didNotUnderstand: true,
            misunderstandingCount: nextMisunderstandingCandidate,
            needsStaffEscalation: false,
            isMedicalRedirect: false,
            simpleSteps:
              effectiveLanguage === 'hi'
                ? prevLoc.simpleStepsHi
                : prevLoc.simpleStepsEn,
          });
        }
      }

      // 8. Deterministic verified department & medical-redirect matching (zero LLM latency/hallucination)
      const deterministicMatch = classifyVerifiedDestinationDeterministically(
        trimmedMessage,
        activeTokenInfo,
        history
      );

      let classifiedLanguage: LanguageCode = effectiveLanguage;
      let classifiedDestinationId: string = deterministicMatch?.destinationId ?? '';
      let classifiedDidNotUnderstand = explicitConfusion;
      let classifiedNeedsEscalation = false;
      let classifiedMedicalRedirect =
        deterministicMatch?.isMedicalRedirect ?? false;

      // 9. Gemini used ONLY as an intent/destination classifier (NEVER allowed to generate replyText or steps)
      if (!deterministicMatch) {
        const ai = getAiClient();
        const recentHistory = Array.isArray(history)
          ? history
              .slice(-4)
              .map(
                (turn) =>
                  `${turn.sender === 'patient' ? 'Patient' : 'Aparna'}: ${turn.text}`
              )
              .join('\n')
          : '';

        const userPrompt = `${recentHistory ? `Recent conversation:\n${recentHistory}\n\n` : ''}Patient says: "${trimmedMessage}"`;

        const runClassifierModel = (modelName: string, level: ThinkingLevel) =>
          withRetry(() =>
            ai.models.generateContent({
              model: modelName,
              contents: userPrompt,
              config: {
                systemInstruction: buildClassifierSystemInstruction({
                  language: effectiveLanguage,
                  activeTokenInfo,
                  activeTokenRaw: resolvedTokenCode,
                  misunderstandingCount: nextMisunderstandingCandidate,
                }),
                thinkingConfig: { thinkingLevel: level },
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    language: {
                      type: Type.STRING,
                      description: 'Either "hi" or "en".',
                    },
                    destinationId: {
                      type: Type.STRING,
                      description:
                        'Exact verified ID: registration, general-opd, pathology-lab, radiology, report-counter, pediatrics-opd, cardiology-opd, sahayata-desk, or "unverified".',
                    },
                    didNotUnderstand: {
                      type: Type.BOOLEAN,
                      description:
                        'True if the patient expressed confusion or asked to repeat directions.',
                    },
                    needsStaffEscalation: {
                      type: Type.BOOLEAN,
                      description:
                        'True if the patient explicitly requests a hospital staff escort.',
                    },
                    isMedicalRedirect: {
                      type: Type.BOOLEAN,
                      description:
                        'True if the patient asked for medical diagnosis, medicines, or test recommendations.',
                    },
                  },
                  required: [
                    'language',
                    'destinationId',
                    'didNotUnderstand',
                    'needsStaffEscalation',
                    'isMedicalRedirect',
                  ],
                },
              },
            })
          );

        let response;
        try {
          response = await runClassifierModel(
            'gemini-3.1-flash-lite',
            ThinkingLevel.MINIMAL
          );
        } catch (primaryErr) {
          const msg =
            primaryErr instanceof Error
              ? primaryErr.message
              : String(primaryErr);
          if (
            msg.includes('503') ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('429') ||
            msg.includes('RESOURCE_EXHAUSTED')
          ) {
            response = await runClassifierModel(
              'gemini-4-hydrogen',
              ThinkingLevel.LOW
            );
          } else {
            throw primaryErr;
          }
        }

        const rawJson = (response.text ?? '{}').trim();
        const parsed = JSON.parse(rawJson) as {
          language?: string;
          destinationId?: string;
          didNotUnderstand?: boolean;
          needsStaffEscalation?: boolean;
          isMedicalRedirect?: boolean;
        };

        classifiedLanguage =
          parsed.language === 'en' || parsed.language === 'hi'
            ? parsed.language
            : effectiveLanguage;
        classifiedDestinationId = parsed.destinationId ?? 'unverified';
        classifiedDidNotUnderstand =
          explicitConfusion || Boolean(parsed.didNotUnderstand);
        classifiedNeedsEscalation = Boolean(parsed.needsStaffEscalation);
        classifiedMedicalRedirect = Boolean(parsed.isMedicalRedirect);
      }

      const finalMisunderstandingCount = classifiedDidNotUnderstand
        ? Math.max(nextMisunderstandingCandidate, Number(misunderstandingCount) + 1)
        : 0;
      const finalEscalation =
        finalMisunderstandingCount >= 2 || classifiedNeedsEscalation;

      if (classifiedDidNotUnderstand && !finalEscalation) {
        const prevDestId =
          inferPreviousDestinationId(history) ??
          activeTokenInfo?.departmentId ??
          (nextConversationState === 'REGISTERED_WITH_TOKEN' &&
          isBloodTestContextInHistory(history)
            ? 'pathology-lab'
            : null);
        if (
          prevDestId &&
          (!classifiedDestinationId || classifiedDestinationId === 'unverified')
        ) {
          classifiedDestinationId = prevDestId;
        }
      }

      // Enforce token gate even on classifier output: never reveal pathology-lab without confirmed token
      if (
        classifiedDestinationId === 'pathology-lab' &&
        nextConversationState !== 'REGISTERED_WITH_TOKEN'
      ) {
        const regLoc = getLocationById('registration');
        return await respondWith({
          replyText: EXACT_HI_BLOOD_TEST_REG_RESPONSE,
          language: 'hi',
          conversationState: 'WAITING_FOR_TOKEN',
          detectedToken: null,
          destinationId: isLocationVerifiedForDirections(regLoc)
            ? 'registration'
            : null,
          didNotUnderstand: false,
          misunderstandingCount: 0,
          needsStaffEscalation: false,
          isMedicalRedirect: false,
          simpleSteps: isLocationVerifiedForDirections(regLoc)
            ? regLoc.simpleStepsHi
            : [],
        });
      }

      // Medical advice redirect without inventing OPD room/floor details
      if (classifiedMedicalRedirect && !finalEscalation) {
        const medicalRedirectReply =
          classifiedLanguage === 'hi'
            ? EXACT_HI_MEDICAL_BOUNDARY_RESPONSE
            : EXACT_EN_MEDICAL_BOUNDARY_RESPONSE;
        return await respondWith({
          replyText: medicalRedirectReply,
          language: classifiedLanguage,
          conversationState: nextConversationState,
          detectedToken: resolvedTokenCode,
          destinationId: null,
          didNotUnderstand: false,
          misunderstandingCount: 0,
          needsStaffEscalation: false,
          isMedicalRedirect: true,
          simpleSteps: [],
        });
      }

      // Build response EXCLUSIVELY from verified HOSPITAL_LOCATIONS (or clear unverified Help Desk fallback)
      const targetDestinationId = finalEscalation
        ? 'sahayata-desk'
        : classifiedDestinationId;
      const candidateLoc = getLocationById(targetDestinationId);

      if (
        !candidateLoc ||
        targetDestinationId === 'unverified' ||
        !isLocationVerifiedForDirections(candidateLoc)
      ) {
        return await respondWith({
          replyText: buildUnverifiedLocationReply({
            language: classifiedLanguage,
            acknowledgedTokenCode:
              candidateLoc && targetDestinationId !== 'unverified'
                ? resolvedTokenCode
                : null,
            locationNameHi:
              targetDestinationId !== 'unverified'
                ? candidateLoc?.nameHi
                : undefined,
            locationNameEn:
              targetDestinationId !== 'unverified'
                ? candidateLoc?.nameEn
                : undefined,
          }),
          language: classifiedLanguage,
          conversationState: nextConversationState,
          detectedToken: resolvedTokenCode,
          destinationId: 'sahayata-desk',
          didNotUnderstand: classifiedDidNotUnderstand,
          misunderstandingCount: finalMisunderstandingCount,
          needsStaffEscalation: finalEscalation,
          isMedicalRedirect: classifiedMedicalRedirect,
          simpleSteps: unverifiedFallbackSteps(classifiedLanguage),
        });
      }

      if (candidateLoc.id === 'sahayata-desk' && !finalEscalation) {
        const requestedHelpDeskDirectly =
          /sahayata|help\s*desk|सहायता\s*डेस्क|हेल्प\s*डेस्क/i.test(
            trimmedMessage
          );
        return await respondWith({
          replyText: requestedHelpDeskDirectly
            ? buildVerifiedDirectionReply(
                candidateLoc,
                classifiedLanguage,
                activeTokenInfo
              )
            : classifiedLanguage === 'hi'
              ? EXACT_HI_UNVERIFIED_HELP_DESK_RESPONSE
              : EXACT_EN_UNVERIFIED_HELP_DESK_RESPONSE,
          language: classifiedLanguage,
          conversationState: nextConversationState,
          detectedToken: resolvedTokenCode,
          destinationId: 'sahayata-desk',
          didNotUnderstand: classifiedDidNotUnderstand,
          misunderstandingCount: finalMisunderstandingCount,
          needsStaffEscalation: finalEscalation,
          isMedicalRedirect: classifiedMedicalRedirect,
          simpleSteps:
            classifiedLanguage === 'hi'
              ? candidateLoc.simpleStepsHi
              : candidateLoc.simpleStepsEn,
        });
      }

      const finalReplyText = buildVerifiedDirectionReply(
        candidateLoc,
        classifiedLanguage,
        activeTokenInfo,
        {
          acknowledgedTokenCode: resolvedTokenCode,
          isMedicalRedirect: classifiedMedicalRedirect,
          isSimplifiedRepeat: classifiedDidNotUnderstand && !finalEscalation,
          isStaffEscalation: finalEscalation,
        }
      );

      const verifiedSteps =
        classifiedLanguage === 'hi'
          ? candidateLoc.simpleStepsHi
          : candidateLoc.simpleStepsEn;

      return await respondWith({
        replyText: finalReplyText,
        language: classifiedLanguage,
        conversationState: nextConversationState,
        detectedToken: resolvedTokenCode,
        destinationId: candidateLoc.id,
        didNotUnderstand: classifiedDidNotUnderstand,
        misunderstandingCount: finalMisunderstandingCount,
        needsStaffEscalation: finalEscalation,
        isMedicalRedirect: classifiedMedicalRedirect,
        simpleSteps: verifiedSteps,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to process conversation.';
      console.error('[/api/chat error]', err);
      return res.status(500).json({ error: message });
    }
  });

  // Female-voiced TTS Endpoint (for replays and greeting)
  app.post('/api/tts', async (req, res) => {
    try {
      const { text, language = 'hi', slow = false } = req.body as {
        text?: string;
        language?: LanguageCode;
        slow?: boolean;
      };

      const cleanText = String(text ?? '').trim();
      if (!cleanText) {
        return res.status(400).json({ error: 'Text is required for speech.' });
      }

      const base64Audio = await synthesizeSpeechBase64(
        cleanText,
        language,
        Boolean(slow)
      );
      if (!base64Audio) {
        if (Date.now() < ttsQuotaCooldownUntil) {
          return res.json({
            audioBase64: null,
            mimeType: 'audio/wav',
            rateLimited: true,
            retryAfterSeconds: Math.max(
              1,
              Math.ceil((ttsQuotaCooldownUntil - Date.now()) / 1000)
            ),
          });
        }
        return res
          .status(502)
          .json({ error: 'Speech model returned no audio output.' });
      }

      return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to generate voice audio.';
      console.error('[/api/tts error]', err);
      const isRateLimit =
        message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
      return res.status(isRateLimit ? 429 : 500).json({ error: message });
    }
  });

  // Audio Transcription Endpoint (Gemini 3.5 Transcribe)
  app.post('/api/transcribe', async (req, res) => {
    try {
      const {
        audioBase64,
        mimeType = 'audio/webm',
        language = 'hi',
      } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        language?: LanguageCode;
      };

      if (!audioBase64) {
        return res.status(400).json({ error: 'Audio payload is required.' });
      }

      const ai = getAiClient();
      const prompt =
        language === 'hi'
          ? 'Transcribe this patient voice recording strictly word-for-word in full without dropping or altering any words or numbers. When the speaker says individual Hindi digit words (for example "एक दो तीन चार"), transcribe each spoken Hindi digit word verbatim in Devanagari ("एक दो तीन चार")—do NOT convert spoken digit words into Arabic numerals or compound numbers, and do not change any digit. Return only the clean transcription text.'
          : 'Transcribe this patient voice recording strictly word-for-word in full without dropping or altering any words or numbers. When the speaker says individual digit words (e.g., "one two three four" or "एक दो तीन चार"), transcribe each spoken word verbatim without converting them into compound numbers or altering any digit. Return only the clean transcription text.';

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioBase64,
                },
              },
              { text: prompt },
            ],
          },
        })
      );

      const transcript = (response.text ?? '').trim();
      return res.json({ transcript });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to transcribe voice.';
      console.error('[/api/transcribe error]', err);
      return res.status(500).json({ error: message });
    }
  });

  // Hospital Staff / Patient Mitra Dispatch Endpoint
  app.post('/api/staff-request', (req, res) => {
    const { token = null, currentLandmark = 'Main Atrium Entrance' } =
      req.body as {
        token?: string | null;
        currentLandmark?: string;
      };

    const staff = HOSPITAL_STAFF[0];
    const ticketNumber = Math.floor(100 + Math.random() * 900);

    return res.json({
      ticketId: `MITRA-${ticketNumber}`,
      staff,
      token,
      pickupSpotEn: currentLandmark || staff.deskLocationEn,
      pickupSpotHi: staff.deskLocationHi,
      etaMinutes: 2,
    });
  });

  // Serve Frontend via Vite in Dev or Static dist/ in Production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true,
              allowedHosts: ['aparna-hospital-companion-scaler-production.up.railway.app'],},
      
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aparna server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal error starting Aparna server:', err);
  process.exit(1);
});
