export type LanguageCode = 'hi' | 'en';

export type ConversationState =
  | 'NOT_REGISTERED'
  | 'WAITING_FOR_TOKEN'
  | 'REGISTERED_WITH_TOKEN';

export type LocationCategory =
  | 'registration'
  | 'opd'
  | 'lab'
  | 'reports'
  | 'support';

export type FloorZoneColor = 'teal' | 'green' | 'blue' | 'amber';

export interface HospitalLocation {
  id: string;
  directionsVerified: boolean;
  nameEn: string;
  nameHi: string;
  shortNameEn: string;
  shortNameHi: string;
  category: LocationCategory;
  floor: 0 | 1 | 2;
  floorLabelEn: string;
  floorLabelHi: string;
  block: string;
  room: string;
  floorLineColor: FloorZoneColor;
  floorLineEn: string;
  floorLineHi: string;
  landmarksEn: string;
  landmarksHi: string;
  simpleStepsEn: string[];
  simpleStepsHi: string[];
  mapNode: {
    x: number;
    y: number;
    routePoints: string;
  };
}

export interface SamplePatientToken {
  token: string;
  patientName: string;
  departmentId: string;
  stepNumber: number;
  totalSteps: number;
  currentStepEn: string;
  currentStepHi: string;
  nextStopId: string;
  nextStopEn: string;
  nextStopHi: string;
  counterOrRoom: string;
  estimatedWaitMins: number;
  summaryEn: string;
  summaryHi: string;
}

export interface StaffMember {
  id: string;
  name: string;
  roleEn: string;
  roleHi: string;
  deskLocationEn: string;
  deskLocationHi: string;
  languages: string;
}

export interface ChatTurn {
  id: string;
  sender: 'aparna' | 'patient';
  text: string;
  language: LanguageCode;
  timestamp: string;
  simpleSteps?: string[];
  destinationId?: string;
  isSimplifiedRepeat?: boolean;
  isStaffEscalation?: boolean;
  isMedicalRedirect?: boolean;
  detectedToken?: string;
}

export interface ChatApiResponse {
  replyText: string;
  language: LanguageCode;
  conversationState: ConversationState;
  detectedToken: string | null;
  destinationId: string | null;
  didNotUnderstand: boolean;
  misunderstandingCount: number;
  needsStaffEscalation: boolean;
  isMedicalRedirect: boolean;
  simpleSteps: string[];
  audioBase64?: string | null;
}

export interface StaffRequestConfirmation {
  ticketId: string;
  staff: StaffMember;
  token: string | null;
  pickupSpotEn: string;
  pickupSpotHi: string;
  etaMinutes: number;
}
