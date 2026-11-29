import type {
  HospitalLocation,
  SamplePatientToken,
  StaffMember,
} from '../types/aparna.ts';

export const HOSPITAL_NAME_EN = 'Hospital';
export const HOSPITAL_NAME_HI = 'अस्पताल';

export const EXACT_HI_GREETING =
  'नमस्ते, मैं अपर्णा, आपकी हॉस्पिटल साथी हूँ। मैं आपकी क्या मदद कर सकती हूँ?';

export const EXACT_EN_GREETING =
  'Namaste, I am Aparna, your hospital companion. How may I help you today?';

export const EXACT_HI_BLOOD_TEST_REG_RESPONSE =
  'जी, बिल्कुल। सबसे पहले आपको अपना रजिस्ट्रेशन करवाना होगा। रजिस्ट्रेशन काउंटर मुख्य द्वार के पास है। आप वहाँ जाकर अपना रजिस्ट्रेशन करवा लीजिए और अस्पताल से अपना टोकन नंबर लेकर मेरे पास वापस आइए। मैं आपको आगे का रास्ता समझा दूँगी।';

export const EXACT_HI_PATHOLOGY_LAB_RESPONSE =
  'जी, आपका टोकन मिल गया है। खून की जाँच के लिए पैथोलॉजी लैब भूतल पर ब्लॉक A, कमरा 114 में है। रजिस्ट्रेशन काउंटर से फर्श पर बनी हरी लाइन के अनुसार सीधे आगे बढ़िए। आप पैथोलॉजी लैब पहुँच जाएँगे।';

export const EXACT_EN_PATHOLOGY_LAB_RESPONSE =
  'Yes, I have received your token. For your blood test, the Pathology & Blood Test Lab is on the Ground Floor in Block A, Room 114. From the registration counter, follow the green line marked on the floor and continue straight to Block A, Room 114.';

export const EXACT_HI_UNVERIFIED_HELP_DESK_RESPONSE =
  'मुझे इस जगह की सही जानकारी नहीं है। कृपया हेल्प डेस्क से सहायता लीजिए।';

export const EXACT_EN_UNVERIFIED_HELP_DESK_RESPONSE =
  'I cannot confirm the exact location because verified directions are not available. Please ask the Help Desk for assistance.';

export const EXACT_HI_MEDICAL_BOUNDARY_RESPONSE =
  'मैं दवाइयों या इलाज की सलाह नहीं दे सकती। कृपया इस बारे में अपने डॉक्टर से बात कीजिए। मैं अस्पताल में सही जगह तक पहुँचने में आपकी मदद कर सकती हूँ।';

export const EXACT_EN_MEDICAL_BOUNDARY_RESPONSE =
  'I cannot advise on medicines or medical treatment. Please speak with your doctor about this. I can help you find the right place in the hospital.';

export const HOSPITAL_LOCATIONS: HospitalLocation[] = [
  {
    id: 'registration',
    directionsVerified: true,
    nameEn: 'Registration Counter',
    nameHi: 'रजिस्ट्रेशन काउंटर',
    shortNameEn: 'Registration',
    shortNameHi: 'रजिस्ट्रेशन',
    category: 'registration',
    floor: 0,
    floorLabelEn: 'Ground Floor',
    floorLabelHi: 'भूतल',
    block: '',
    room: '',
    floorLineColor: 'teal',
    floorLineEn: '',
    floorLineHi: '',
    landmarksEn: 'Near the Main Entrance Gate',
    landmarksHi: 'मुख्य द्वार के पास',
    simpleStepsEn: [
      'Go to the Registration Counter near the Main Entrance Gate.',
      'Complete your registration with hospital staff to receive your token number, then come back to me.',
    ],
    simpleStepsHi: [
      'मुख्य द्वार के पास रजिस्ट्रेशन काउंटर पर जाइए।',
      'हॉस्पिटल स्टाफ से अपना रजिस्ट्रेशन करवा कर टोकन नंबर लीजिए और मेरे पास वापस आइए।',
    ],
    mapNode: {
      x: 245,
      y: 120,
      routePoints: '75,215 155,215 155,120 245,120',
    },
  },
  {
    id: 'general-opd',
    directionsVerified: false,
    nameEn: 'General Medicine OPD',
    nameHi: 'जनरल मेडिसिन ओपीडी',
    shortNameEn: 'General OPD',
    shortNameHi: 'जनरल ओपीडी',
    category: 'opd',
    floor: 0,
    floorLabelEn: '',
    floorLabelHi: '',
    block: '',
    room: '',
    floorLineColor: 'blue',
    floorLineEn: '',
    floorLineHi: '',
    landmarksEn: '',
    landmarksHi: '',
    simpleStepsEn: [],
    simpleStepsHi: [],
    mapNode: {
      x: 425,
      y: 85,
      routePoints: '',
    },
  },
  {
    id: 'pathology-lab',
    directionsVerified: true,
    nameEn: 'Pathology & Blood Test Lab',
    nameHi: 'पैथोलॉजी लैब',
    shortNameEn: 'Pathology Lab',
    shortNameHi: 'पैथोलॉजी लैब',
    category: 'lab',
    floor: 0,
    floorLabelEn: 'Ground Floor',
    floorLabelHi: 'भूतल',
    block: 'Block A',
    room: 'Room 114',
    floorLineColor: 'green',
    floorLineEn: 'Green Line on Floor',
    floorLineHi: 'फर्श पर बनी हरी लाइन',
    landmarksEn:
      'From the registration counter, follow the green line marked on the floor and continue straight to Block A, Room 114.',
    landmarksHi:
      'रजिस्ट्रेशन काउंटर से फर्श पर बनी हरी लाइन के अनुसार सीधे आगे बढ़िए',
    simpleStepsEn: [
      'Walk forward from the Registration Counter.',
      'Keep following the green line on the floor.',
      'On the Ground Floor, you will find Room 114 in Block A.',
      'That is where your blood test will be done.',
    ],
    simpleStepsHi: [
      'आप रजिस्ट्रेशन काउंटर से आगे चलिए।',
      'फर्श पर बनी हरी लाइन को देखते हुए चलते रहिए।',
      'भूतल पर आपको ब्लॉक A में कमरा 114 मिलेगा।',
      'वहीं खून की जाँच होगी।',
    ],
    mapNode: {
      x: 410,
      y: 116,
      routePoints: '190,116 345,116',
    },
  },
  {
    id: 'radiology',
    directionsVerified: false,
    nameEn: 'Radiology, X-Ray & Ultrasound Wing',
    nameHi: 'एक्स-रे और अल्ट्रासाउंड विभाग',
    shortNameEn: 'X-Ray & Scan',
    shortNameHi: 'एक्स-रे / स्कैन',
    category: 'lab',
    floor: 0,
    floorLabelEn: '',
    floorLabelHi: '',
    block: '',
    room: '',
    floorLineColor: 'green',
    floorLineEn: '',
    floorLineHi: '',
    landmarksEn: '',
    landmarksHi: '',
    simpleStepsEn: [],
    simpleStepsHi: [],
    mapNode: {
      x: 465,
      y: 280,
      routePoints: '',
    },
  },
  {
    id: 'report-counter',
    directionsVerified: false,
    nameEn: 'Diagnostic Report Collection Desk',
    nameHi: 'जांच रिपोर्ट काउंटर',
    shortNameEn: 'Report Desk',
    shortNameHi: 'रिपोर्ट काउंटर',
    category: 'reports',
    floor: 0,
    floorLabelEn: '',
    floorLabelHi: '',
    block: '',
    room: '',
    floorLineColor: 'amber',
    floorLineEn: '',
    floorLineHi: '',
    landmarksEn: '',
    landmarksHi: '',
    simpleStepsEn: [],
    simpleStepsHi: [],
    mapNode: {
      x: 245,
      y: 275,
      routePoints: '',
    },
  },
  {
    id: 'pediatrics-opd',
    directionsVerified: false,
    nameEn: 'Pediatrics & Child Care Clinic',
    nameHi: 'बाल रोग विभाग',
    shortNameEn: 'Child Care',
    shortNameHi: 'बाल रोग',
    category: 'opd',
    floor: 1,
    floorLabelEn: '',
    floorLabelHi: '',
    block: '',
    room: '',
    floorLineColor: 'blue',
    floorLineEn: '',
    floorLineHi: '',
    landmarksEn: '',
    landmarksHi: '',
    simpleStepsEn: [],
    simpleStepsHi: [],
    mapNode: {
      x: 420,
      y: 120,
      routePoints: '',
    },
  },
  {
    id: 'cardiology-opd',
    directionsVerified: false,
    nameEn: 'Cardiology & ECG Department',
    nameHi: 'हृदय रोग विभाग',
    shortNameEn: 'Cardiology',
    shortNameHi: 'हृदय रोग विभाग',
    category: 'opd',
    floor: 2,
    floorLabelEn: '',
    floorLabelHi: '',
    block: '',
    room: '',
    floorLineColor: 'blue',
    floorLineEn: '',
    floorLineHi: '',
    landmarksEn: '',
    landmarksHi: '',
    simpleStepsEn: [],
    simpleStepsHi: [],
    mapNode: {
      x: 435,
      y: 165,
      routePoints: '',
    },
  },
  {
    id: 'sahayata-desk',
    directionsVerified: true,
    nameEn: 'Help Desk',
    nameHi: 'हेल्प डेस्क',
    shortNameEn: 'Help Desk',
    shortNameHi: 'हेल्प डेस्क',
    category: 'support',
    floor: 0,
    floorLabelEn: 'Ground Floor',
    floorLabelHi: 'भूतल',
    block: '',
    room: '',
    floorLineColor: 'amber',
    floorLineEn: '',
    floorLineHi: '',
    landmarksEn: 'At the hospital Help Desk',
    landmarksHi: 'अस्पताल के हेल्प डेस्क पर',
    simpleStepsEn: [
      'Please visit the hospital Help Desk.',
      'Our hospital staff at the Help Desk will confirm the exact location and guide you.',
    ],
    simpleStepsHi: [
      'कृपया अस्पताल के हेल्प डेस्क पर जाइए।',
      'वहाँ मौजूद हॉस्पिटल स्टाफ आपको सही स्थान बताकर आपकी सहायता करेंगे।',
    ],
    mapNode: {
      x: 155,
      y: 165,
      routePoints: '75,215 155,215 155,165',
    },
  },
];

export const SAMPLE_PATIENT_TOKENS: SamplePatientToken[] = [
  {
    token: 'AS-104',
    patientName: 'Ramesh Kulkarni',
    departmentId: 'general-opd',
    stepNumber: 2,
    totalSteps: 3,
    currentStepEn: 'General Medicine OPD',
    currentStepHi: 'जनरल मेडिसिन ओपीडी',
    nextStopId: 'pathology-lab',
    nextStopEn: 'Pathology & Blood Test Lab (Ground Floor, Block A, Room 114)',
    nextStopHi: 'पैथोलॉजी लैब (भूतल, ब्लॉक A, कमरा 114)',
    counterOrRoom: 'Ask Help Desk for exact room',
    estimatedWaitMins: 8,
    summaryEn: 'Sample token AS-104 is assigned to General Medicine OPD.',
    summaryHi: 'उदाहरण टोकन AS-104 जनरल मेडिसिन ओपीडी के लिए है।',
  },
  {
    token: 'AS-208',
    patientName: 'Sunita Devi',
    departmentId: 'pathology-lab',
    stepNumber: 1,
    totalSteps: 2,
    currentStepEn: 'Pathology & Blood Test Lab (Ground Floor, Block A, Room 114)',
    currentStepHi: 'पैथोलॉजी लैब (भूतल, ब्लॉक A, कमरा 114)',
    nextStopId: 'report-counter',
    nextStopEn: 'Diagnostic Report Desk',
    nextStopHi: 'जांच रिपोर्ट काउंटर',
    counterOrRoom: 'Ground Floor · Block A, Room 114',
    estimatedWaitMins: 5,
    summaryEn: 'Sample token AS-208 is assigned to Pathology & Blood Test Lab (Ground Floor, Block A, Room 114).',
    summaryHi: 'उदाहरण टोकन AS-208 पैथोलॉजी लैब (भूतल, ब्लॉक A, कमरा 114) के लिए है।',
  },
  {
    token: 'AS-315',
    patientName: 'Arjun Verma',
    departmentId: 'report-counter',
    stepNumber: 3,
    totalSteps: 3,
    currentStepEn: 'Diagnostic Report Desk',
    currentStepHi: 'जांच रिपोर्ट काउंटर',
    nextStopId: 'cardiology-opd',
    nextStopEn: 'Cardiology Department',
    nextStopHi: 'हृदय रोग विभाग',
    counterOrRoom: 'Ask Help Desk for exact desk',
    estimatedWaitMins: 3,
    summaryEn: 'Sample token AS-315 is assigned to Diagnostic Report Desk.',
    summaryHi: 'उदाहरण टोकन AS-315 जांच रिपोर्ट काउंटर के लिए है।',
  },
  {
    token: 'AS-412',
    patientName: 'Meena Sharma',
    departmentId: 'radiology',
    stepNumber: 1,
    totalSteps: 2,
    currentStepEn: 'Radiology / X-Ray',
    currentStepHi: 'एक्स-रे और अल्ट्रासाउंड विभाग',
    nextStopId: 'report-counter',
    nextStopEn: 'Diagnostic Report Desk',
    nextStopHi: 'जांच रिपोर्ट काउंटर',
    counterOrRoom: 'Ask Help Desk for exact room',
    estimatedWaitMins: 12,
    summaryEn: 'Sample token AS-412 is assigned to Radiology / X-Ray.',
    summaryHi: 'उदाहरण टोकन AS-412 एक्स-रे विभाग के लिए है।',
  },
  {
    token: 'AS-501',
    patientName: 'Kavita Nair',
    departmentId: 'registration',
    stepNumber: 1,
    totalSteps: 3,
    currentStepEn: 'Registration Counter (Near Main Entrance Gate)',
    currentStepHi: 'रजिस्ट्रेशन काउंटर (मुख्य द्वार के पास)',
    nextStopId: 'pediatrics-opd',
    nextStopEn: 'Pediatrics Department',
    nextStopHi: 'बाल रोग विभाग',
    counterOrRoom: 'Near Main Entrance Gate',
    estimatedWaitMins: 4,
    summaryEn: 'Sample token AS-501 is at Registration Counter near the Main Entrance Gate.',
    summaryHi: 'उदाहरण टोकन AS-501 मुख्य द्वार के पास रजिस्ट्रेशन काउंटर के लिए है।',
  },
];

export const HOSPITAL_STAFF: StaffMember[] = [
  {
    id: 'staff-priya',
    name: 'Priya Nair',
    roleEn: 'Senior Patient Mitra Coordinator',
    roleHi: 'वरिष्ठ पेशेंट मित्र (सहायता समन्वयक)',
    deskLocationEn: 'Help Desk',
    deskLocationHi: 'हेल्प डेस्क',
    languages: 'Hindi, English, Marathi',
  },
  {
    id: 'staff-rahul',
    name: 'Rahul Deshmukh',
    roleEn: 'Patient Escort & Wayfinding Guide',
    roleHi: 'पेशेंट गाइड (रास्ता सहायक)',
    deskLocationEn: 'Help Desk',
    deskLocationHi: 'हेल्प डेस्क',
    languages: 'Hindi, English',
  },
];

export function findTokenInText(text: string): SamplePatientToken | null {
  const upper = text.toUpperCase();
  const explicitMatch = upper.match(/\bAS[-\s]?(\d{3})\b/);
  if (explicitMatch) {
    const normalized = `AS-${explicitMatch[1]}`;
    const found = SAMPLE_PATIENT_TOKENS.find((t) => t.token === normalized);
    if (found) return found;
  }
  const digitMatch = upper.match(/\b(104|208|315|412|501)\b/);
  if (digitMatch) {
    const normalized = `AS-${digitMatch[1]}`;
    return SAMPLE_PATIENT_TOKENS.find((t) => t.token === normalized) ?? null;
  }
  return null;
}

const DEVANAGARI_DIGITS_MAP: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

// Strict 1-to-1 digit mapping: never interpret sequences via compound number-word arithmetic
const SPOKEN_DIGIT_WORD_MAP: Record<string, string> = {
  '0': '0',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  शून्य: '0',
  सून्य: '0',
  सिफर: '0',
  सिफ़र: '0',
  जीरो: '0',
  ज़ीरो: '0',
  ज़िरो: '0',
  जीरों: '0',
  zero: '0',
  oh: '0',
  एक: '1',
  इक: '1',
  ek: '1',
  one: '1',
  दो: '2',
  do: '2',
  two: '2',
  तीन: '3',
  तिन: '3',
  teen: '3',
  three: '3',
  चार: '4',
  char: '4',
  chaar: '4',
  four: '4',
  पाँच: '5',
  पांच: '5',
  paanch: '5',
  panch: '5',
  five: '5',
  छह: '6',
  छः: '6',
  छे: '6',
  छ: '6',
  chhah: '6',
  chhe: '6',
  che: '6',
  six: '6',
  सात: '7',
  saat: '7',
  seven: '7',
  आठ: '8',
  aath: '8',
  eight: '8',
  नौ: '9',
  नो: '9',
  nau: '9',
  nine: '9',
};

const SPOKEN_LETTER_WORD_MAP: Record<string, string> = {
  ए: 'A',
  एस: 'S',
  टी: 'T',
  बी: 'B',
  सी: 'C',
  डी: 'D',
  ई: 'E',
  एम: 'M',
  पी: 'P',
  आर: 'R',
};

export function toAsciiNumerals(text: string): string {
  return text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS_MAP[ch] ?? ch);
}

function cleanWordToken(word: string): string {
  return word.replace(/^[.,!?;:"'()[\]।–—-]+|[.,!?;:"'()[\]।–—-]+$/g, '');
}

function tokenizeSpokenSegment(segment: string): string[] {
  const ascii = toAsciiNumerals(segment).trim();
  // Split hyphenated or comma-joined Hindi/English digit sequences (e.g. "एक-दो-तीन-चार" or "1, 2, 3, 4")
  // while keeping alphanumeric tokens like "AS-208" intact.
  const separated = ascii
    .replace(/([A-Za-z]{1,3}-\d{2,6})/g, ' $1 ')
    .replace(/(?<![A-Za-z0-9])[-–—,/]+|[-–—,/]+(?![0-9])/g, ' ')
    .replace(/([^\x00-\x7F])[-–—,/]+([^\x00-\x7F])/g, '$1 $2')
    .replace(/(\d)[,\s]+(?=\d)/g, '$1 ');

  return separated
    .split(/\s+/)
    .map(cleanWordToken)
    .filter(Boolean);
}

function parseLeadingSpokenToken(segment: string): {
  code: string | null;
  singleDigitOnly: boolean;
} {
  const words = tokenizeSpokenSegment(segment);

  if (words.length === 0) return { code: null, singleDigitOnly: false };

  // Direct hyphenated alphanumeric token like AS-208 or T-45 (not REG-)
  const firstUpper = words[0].toUpperCase();
  if (/^[A-Z]{1,3}-\d{2,6}$/.test(firstUpper) && !firstUpper.startsWith('REG-')) {
    return { code: firstUpper, singleDigitOnly: false };
  }

  let letters = '';
  let digits = '';
  let startedDigits = false;

  for (let i = 0; i < words.length; i++) {
    const rawWord = words[i];
    const lowerWord = rawWord.toLowerCase();
    const upperWord = rawWord.toUpperCase();

    // Already combined letters+digits like AS208
    const combinedMatch = upperWord.match(/^([A-Z]{1,3})[-]?(\d{2,6})$/);
    if (!startedDigits && !letters && combinedMatch && combinedMatch[1] !== 'REG') {
      return {
        code: `${combinedMatch[1]}-${combinedMatch[2]}`,
        singleDigitOnly: false,
      };
    }

    // Optional spoken or Latin letter prefix (e.g. "ए एस" or "A S" or "AS") before digits
    if (!startedDigits && letters.length < 3) {
      if (SPOKEN_LETTER_WORD_MAP[rawWord]) {
        letters += SPOKEN_LETTER_WORD_MAP[rawWord];
        continue;
      }
      if (/^[A-Z]{1,2}$/.test(upperWord) && !SPOKEN_DIGIT_WORD_MAP[lowerWord]) {
        letters += upperWord;
        continue;
      }
    }

    if (SPOKEN_DIGIT_WORD_MAP[lowerWord] !== undefined) {
      startedDigits = true;
      digits += SPOKEN_DIGIT_WORD_MAP[lowerWord];
      continue;
    }

    if (/^\d{1,6}$/.test(rawWord)) {
      startedDigits = true;
      digits += rawWord;
      continue;
    }

    // Ignore harmless separator words inside a token phrase like "डैश" / "dash"
    if (
      (letters || startedDigits) &&
      /^(dash|डैश|-)$/i.test(lowerWord)
    ) {
      continue;
    }

    break;
  }

  if (!digits) {
    return { code: null, singleDigitOnly: false };
  }

  if (digits.length === 1 && !letters) {
    return { code: null, singleDigitOnly: true };
  }

  if (letters && letters !== 'REG') {
    return { code: `${letters}-${digits}`, singleDigitOnly: false };
  }

  if (digits.length >= 2 && digits.length <= 6) {
    return { code: digits, singleDigitOnly: false };
  }

  return { code: null, singleDigitOnly: false };
}

function parseTrailingSpokenToken(prefixSegment: string): string | null {
  const words = tokenizeSpokenSegment(prefixSegment);

  if (words.length === 0) return null;

  const collected: string[] = [];
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i];
    const lower = w.toLowerCase();
    if (
      SPOKEN_DIGIT_WORD_MAP[lower] !== undefined ||
      /^\d{1,6}$/.test(w) ||
      SPOKEN_LETTER_WORD_MAP[w] ||
      /^[A-Za-z]{1,3}-\d{2,6}$/.test(w)
    ) {
      collected.unshift(w);
    } else {
      break;
    }
  }

  if (collected.length === 0) return null;
  return parseLeadingSpokenToken(collected.join(' ')).code;
}

function findConsecutiveSpokenDigits(
  text: string,
  allowTwoDigitRuns: boolean
): string | null {
  const words = tokenizeSpokenSegment(text);

  const nonTokenUnits =
    /^(दिन|घंटे|घंटा|मिनट|साल|महीने|महीना|बार|रुपये|कदम|नंबर|day|days|hour|hours|minute|minutes|year|years|month|months|times|steps)$/i;

  let runDigits = '';
  let runWordsCount = 0;
  const minWords = allowTwoDigitRuns ? 2 : 3;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const mapped = SPOKEN_DIGIT_WORD_MAP[w.toLowerCase()];
    if (mapped !== undefined) {
      runDigits += mapped;
      runWordsCount++;
    } else {
      if (
        runWordsCount >= minWords &&
        runDigits.length >= minWords &&
        runDigits.length <= 6 &&
        !nonTokenUnits.test(w)
      ) {
        return runDigits;
      }
      runDigits = '';
      runWordsCount = 0;
    }
  }

  if (
    runWordsCount >= minWords &&
    runDigits.length >= minWords &&
    runDigits.length <= 6
  ) {
    return runDigits;
  }
  return null;
}

function normalizeSampleMatch(rawCode: string): {
  tokenCode: string;
  sampleToken: SamplePatientToken | null;
} {
  const upper = rawCode.toUpperCase().replace(/\s+/g, '-');
  const sample =
    SAMPLE_PATIENT_TOKENS.find(
      (t) => t.token === upper || t.token === `AS-${upper}`
    ) ?? null;

  if (sample) {
    return { tokenCode: sample.token, sampleToken: sample };
  }

  return { tokenCode: upper, sampleToken: null };
}

function stripNonTokenNumberPhrases(text: string): string {
  const digitWordPattern =
    '(?:शून्य|सून्य|सिफर|सिफ़र|जीरो|ज़ीरो|ज़िरो|zero|एक|इक|ek|one|दो|do|two|तीन|तिन|teen|three|चार|char|chaar|four|पाँच|पांच|paanch|panch|five|छह|छः|छे|छ|chhah|chhe|che|six|सात|saat|seven|आठ|aath|eight|नौ|नो|nau|nine)';

  return toAsciiNumerals(text)
    .replace(
      new RegExp(
        `(?:registration|reg\\.?|रजिस्ट्रेशन|पंजीकरण|रजि\\.?|slip|receipt|पर्ची|रसीद|uhid|mrn)\\s*(?:no\\.?|number|id|code|नंबर|संख्या)?\\s*(?:is|है|:|-)?\\s*(?:[A-Z]{0,4}[-\\s]?\\d{1,6}|(?:${digitWordPattern}\\s*){1,6})`,
        'gi'
      ),
      ' '
    )
    .replace(
      new RegExp(
        `\\b(?:[A-Z]{0,4}[-\\s]?\\d{1,6}|(?:${digitWordPattern}\\s*){1,6})\\s*(?:is\\s*(?:my|the)?\\s*)?(?:registration|reg\\.?|रजिस्ट्रेशन|पंजीकरण)\\s*(?:no\\.?|number|id|नंबर|संख्या)?`,
        'gi'
      ),
      ' '
    )
    .replace(/\bREG[-\s]?\d+\b/gi, ' ')
    .replace(
      /(?:room|कमरा|counter|काउंटर)\s*(?:no\.?|number|नंबर)?\s*\d{1,4}(?:\s*(?:and|और|–|-)\s*\d{1,2})?/gi,
      ' '
    );
}

export function extractConfirmedTokenFromText(
  text: string,
  allowBareSampleDigits = false
): {
  tokenCode: string | null;
  sampleToken: SamplePatientToken | null;
  singleDigitAttempt?: boolean;
} {
  const sanitized = stripNonTokenNumberPhrases(text);
  const upper = sanitized.toUpperCase();

  // 1. Explicit AS-XXX token code (e.g., AS-208 or AS 208)
  const asMatch = upper.match(/\bAS[-\s]?(\d{3})\b/);
  if (asMatch) {
    return normalizeSampleMatch(`AS-${asMatch[1]}`);
  }

  // 2. Spoken "ए एस" + spoken/numeric digits anywhere in sentence
  const hindiAsMatch = sanitized.match(
    /(?:^|\s)ए\s*एस\s+([^\n।.,!?]+)/i
  );
  if (hindiAsMatch) {
    const parsed = parseLeadingSpokenToken(`AS ${hindiAsMatch[1]}`);
    if (parsed.code) {
      return normalizeSampleMatch(parsed.code);
    }
  }

  // 3. Explicit token phrase (e.g., "मेरा टोकन नंबर एक दो तीन चार है", "token is 1234", "टोकन १२३४")
  const tokenAnchorRegex =
    /(?:token|टोकन)\s*(?:no\.?|number|id|नंबर|संख्या)?\s*(?:is|है|:|-)?\s*/gi;
  let singleDigitSeen = false;
  for (const anchor of sanitized.matchAll(tokenAnchorRegex)) {
    const afterIndex = (anchor.index ?? 0) + anchor[0].length;
    const afterSegment = sanitized.slice(afterIndex);
    const parsedAfter = parseLeadingSpokenToken(afterSegment);
    if (parsedAfter.code) {
      return normalizeSampleMatch(parsedAfter.code);
    }
    if (parsedAfter.singleDigitOnly) {
      singleDigitSeen = true;
    }

    const beforeSegment = sanitized.slice(0, anchor.index ?? 0);
    const parsedBefore = parseTrailingSpokenToken(beforeSegment);
    if (parsedBefore) {
      return normalizeSampleMatch(parsedBefore);
    }
  }

  // 4. Explicit custom alphanumeric token with hyphen (e.g., T-45) not matching REG-
  const customMatch = upper.match(/\b([A-Z]{1,3}-\d{2,6})\b/);
  if (customMatch && !customMatch[1].startsWith('REG-')) {
    return normalizeSampleMatch(customMatch[1]);
  }

  // 5. Multi-digit spoken sequence (e.g., "एक दो तीन चार" or "one two three four") anywhere in sentence
  const spokenRun = findConsecutiveSpokenDigits(
    sanitized,
    allowBareSampleDigits
  );
  if (spokenRun) {
    return normalizeSampleMatch(spokenRun);
  }

  // 6. Bare numeric tokens when Aparna is waiting for a token reply (1234 or sample digits 104|208|315|412|501)
  if (allowBareSampleDigits) {
    const bareDigits = upper.match(/\b(\d{2,6})\b/);
    if (bareDigits) {
      return normalizeSampleMatch(bareDigits[1]);
    }
  }

  return {
    tokenCode: null,
    sampleToken: null,
    singleDigitAttempt: singleDigitSeen,
  };
}

export function hasUnrecognizedTokenAttempt(
  text: string,
  singleDigitAttempt = false
): boolean {
  if (singleDigitAttempt) return true;
  const askingWhereToGetToken =
    /(कहाँ\s*(मिलेगा|बनेगा|लेना|जाना)|where\s*(to|do\s*i)\s*get|how\s*to\s*get|नहीं\s*मिला|don't\s*have|do\s*not\s*have|बताइए|चाहिए)/i.test(
      text
    );
  if (askingWhereToGetToken) return false;

  return (
    /(?:मेरा|my|अपना)\s*(?:token|टोकन)\s*(?:no\.?|number|id|नंबर|संख्या)?\s+(?:is|है|:|-|\S+)/i.test(
      text
    ) ||
    /(?:token|टोकन)\s*(?:no\.?|number|id|नंबर|संख्या)\s*(?:is|है|:|-)?\s+\S+/i.test(
      text
    )
  );
}

export function getLocationById(id: string | null | undefined): HospitalLocation | null {
  if (!id) return null;
  return HOSPITAL_LOCATIONS.find((loc) => loc.id === id) ?? null;
}

export function isLocationVerifiedForDirections(
  loc: HospitalLocation | null | undefined
): loc is HospitalLocation & { directionsVerified: true } {
  if (!loc || !loc.directionsVerified) return false;
  return Boolean(
    loc.id &&
      loc.nameEn.trim() &&
      loc.nameHi.trim() &&
      Array.isArray(loc.simpleStepsEn) &&
      loc.simpleStepsEn.length > 0 &&
      Array.isArray(loc.simpleStepsHi) &&
      loc.simpleStepsHi.length > 0
  );
}

function toHindiDisplayLabel(raw: string): string {
  return raw
    .replace(/\s*\((?:ग्राउंड फ्लोर|1st Floor|2nd Floor|May I Help You)\)/gi, '')
    .replace(/\bBlock\s*A\b/gi, 'ब्लॉक A')
    .replace(/\bBlock\s*B\b/gi, 'ब्लॉक B')
    .replace(/\bCounter\s*([0-9–-]+)/gi, 'काउंटर $1')
    .replace(/\bRoom\s*(\d+)/gi, 'कमरा $1')
    .trim();
}

export function buildUnverifiedLocationReply(params: {
  language: 'hi' | 'en';
  acknowledgedTokenCode?: string | null;
  locationNameHi?: string;
  locationNameEn?: string;
}): string {
  const { language, acknowledgedTokenCode, locationNameHi, locationNameEn } =
    params;

  if (language === 'hi') {
    const tokenPrefix = acknowledgedTokenCode
      ? `जी, आपका टोकन ${acknowledgedTokenCode} मिल गया है। `
      : '';
    if (locationNameHi) {
      return `${tokenPrefix}मैं अभी ${locationNameHi} के सही स्थान और रास्ते की पुष्टि नहीं कर सकती क्योंकि इसकी पक्की जानकारी उपलब्ध नहीं है। कृपया हेल्प डेस्क से सहायता लीजिए।`;
    }
    if (acknowledgedTokenCode) {
      return `${tokenPrefix}मुझे इस जगह की सही जानकारी नहीं है, इसलिए मैं इसके स्थान की पुष्टि नहीं कर सकती। कृपया हेल्प डेस्क से सहायता लीजिए।`;
    }
    return EXACT_HI_UNVERIFIED_HELP_DESK_RESPONSE;
  }

  const tokenPrefix = acknowledgedTokenCode
    ? `Thank you, I have confirmed your token ${acknowledgedTokenCode}. `
    : '';
  if (locationNameEn) {
    return `${tokenPrefix}I cannot confirm the exact location or directions for ${locationNameEn} because verified directions are not available. Please ask the Help Desk for assistance.`;
  }
  return `${tokenPrefix}${EXACT_EN_UNVERIFIED_HELP_DESK_RESPONSE}`;
}

export function buildVerifiedDirectionReply(
  loc: HospitalLocation,
  language: 'hi' | 'en',
  tokenInfo?: SamplePatientToken | null,
  options?: {
    acknowledgedTokenCode?: string | null;
    isMedicalRedirect?: boolean;
    isSimplifiedRepeat?: boolean;
    isStaffEscalation?: boolean;
  }
): string {
  const tokenCode = options?.acknowledgedTokenCode ?? tokenInfo?.token ?? null;

  if (options?.isStaffEscalation || loc.id === 'sahayata-desk') {
    if (language === 'hi') {
      return options?.isStaffEscalation
        ? 'चिंता बिल्कुल न करें। कृपया अस्पताल के हेल्प डेस्क पर जाइए—वहाँ हमारे हॉस्पिटल स्टाफ आपकी मदद करेंगे।'
        : 'कृपया अस्पताल के हेल्प डेस्क पर जाइए। वहाँ हमारे हॉस्पिटल स्टाफ आपकी सहायता करेंगे।';
    }
    return options?.isStaffEscalation
      ? 'Please do not worry. Please go to the hospital Help Desk, where our hospital staff will assist you in person.'
      : 'Please go to the hospital Help Desk. Our hospital staff there will help you.';
  }

  if (!isLocationVerifiedForDirections(loc)) {
    return buildUnverifiedLocationReply({
      language,
      acknowledgedTokenCode: tokenCode,
      locationNameHi: loc.nameHi,
      locationNameEn: loc.nameEn,
    });
  }

  if (options?.isSimplifiedRepeat) {
    if (loc.id === 'pathology-lab') {
      if (language === 'hi') {
        return 'कोई बात नहीं। आप रजिस्ट्रेशन काउंटर से आगे चलिए। फर्श पर बनी हरी लाइन को देखते हुए चलते रहिए। भूतल पर आपको ब्लॉक A में कमरा 114 मिलेगा। वहीं खून की जाँच होगी।';
      }
      return 'No problem at all. Walk forward from the Registration Counter. Keep following the green line on the floor. On the Ground Floor, you will find Room 114 in Block A. That is where your blood test will be done.';
    }
    if (loc.id === 'registration') {
      if (language === 'hi') {
        return 'कोई बात नहीं। मुख्य द्वार के पास ही रजिस्ट्रेशन काउंटर है। पहले वहाँ जाकर अपना रजिस्ट्रेशन करवाइए। वहाँ से आपको टोकन नंबर मिलेगा। फिर आप मेरे पास वापस आ जाइए।';
      }
      return 'No problem at all. The Registration Counter is right near the Main Entrance Gate. Please go there first for your registration. You will receive a token number there. Then come back to me with that number.';
    }
    if (language === 'hi') {
      return `कोई बात नहीं। ${loc.simpleStepsHi.join(' ')}`;
    }
    return `No problem at all. ${loc.simpleStepsEn.join(' ')}`;
  }

  if (loc.id === 'pathology-lab' && !options?.isMedicalRedirect) {
    if (language === 'hi') {
      return tokenCode
        ? `जी, आपका टोकन नंबर ${tokenCode} मिल गया है। खून की जाँच के लिए पैथोलॉजी लैब भूतल पर ब्लॉक A, कमरा 114 में है। रजिस्ट्रेशन काउंटर से फर्श पर बनी हरी लाइन के अनुसार सीधे आगे बढ़िए। आप पैथोलॉजी लैब पहुँच जाएँगे।`
        : 'खून की जाँच के लिए पैथोलॉजी लैब भूतल पर ब्लॉक A, कमरा 114 में है। रजिस्ट्रेशन काउंटर से फर्श पर बनी हरी लाइन के अनुसार सीधे आगे बढ़िए। आप पैथोलॉजी लैब पहुँच जाएँगे।';
    }
    return tokenCode
      ? `Yes, I have received your token number ${tokenCode}. For your blood test, the Pathology & Blood Test Lab is on the Ground Floor in Block A, Room 114. From the registration counter, follow the green line marked on the floor and continue straight to Block A, Room 114.`
      : 'For your blood test, the Pathology & Blood Test Lab is on the Ground Floor in Block A, Room 114. From the registration counter, follow the green line marked on the floor and continue straight to Block A, Room 114.';
  }

  if (language === 'hi') {
    const tokenPrefix = tokenCode
      ? `जी, आपका टोकन ${tokenCode} मिल गया है। `
      : '';
    const medicalPrefix = options?.isMedicalRedirect
      ? 'मैं डॉक्टर नहीं हूँ और बीमारी, जांच या दवा की सलाह नहीं दे सकती। कृपया डॉक्टर से मिलने के लिए '
      : '';
    const placeDetails = [
      loc.floorLabelHi ? `${toHindiDisplayLabel(loc.floorLabelHi)} पर` : '',
      loc.block ? toHindiDisplayLabel(loc.block) : '',
      loc.room ? toHindiDisplayLabel(loc.room) : '',
      loc.landmarksHi ? toHindiDisplayLabel(loc.landmarksHi) : '',
    ]
      .filter(Boolean)
      .join(', ');
    return placeDetails
      ? `${medicalPrefix}${tokenPrefix}${loc.nameHi} ${placeDetails} है।`
      : `${medicalPrefix}${tokenPrefix}${loc.simpleStepsHi.join(' ')}`;
  }

  const tokenPrefix = tokenCode
    ? `Thank you, I have confirmed your token ${tokenCode}. `
    : '';
  const medicalPrefix = options?.isMedicalRedirect
    ? 'I am not a doctor and cannot give medical advice or recommend tests. To consult a doctor, '
    : '';
  const placeDetailsEn = [loc.floorLabelEn, loc.block, loc.room, loc.landmarksEn]
    .filter(Boolean)
    .join(', ');
  return placeDetailsEn
    ? `${medicalPrefix}${tokenPrefix}${loc.nameEn} is located on ${placeDetailsEn}.`
    : `${medicalPrefix}${tokenPrefix}${loc.simpleStepsEn.join(' ')}`;
}
