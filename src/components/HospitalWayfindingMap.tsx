import { Compass, MapPin, Navigation } from 'lucide-react';
import { HOSPITAL_LOCATIONS } from '../data/hospitalData';
import type { HospitalLocation, LanguageCode } from '../types/aparna';

interface HospitalWayfindingMapProps {
  language: LanguageCode;
  activeDestinationId: string | null;
  onSelectLocation: (loc: HospitalLocation) => void;
}

const ZONE_STROKE: Record<string, string> = {
  teal: '#0F766E',
  green: '#15803D',
  blue: '#1D4ED8',
  amber: '#B45309',
};

export function HospitalWayfindingMap({
  language,
  activeDestinationId,
  onSelectLocation,
}: HospitalWayfindingMapProps) {
  const verifiedLocations = HOSPITAL_LOCATIONS.filter(
    (l) => l.directionsVerified
  );
  const activeLocation =
    verifiedLocations.find((l) => l.id === activeDestinationId) ??
    verifiedLocations[0];

  const activeColor = ZONE_STROKE[activeLocation.floorLineColor] ?? '#0F766E';

  const nodeCoords: Record<string, { x: number; y: number; subHi: string; subEn: string }> = {
    registration: {
      x: 155,
      y: 84,
      subHi: 'मुख्य द्वार के पास',
      subEn: 'Near Main Gate',
    },
    'pathology-lab': {
      x: 355,
      y: 84,
      subHi: 'ब्लॉक A · कमरा 114',
      subEn: 'Block A · Room 114',
    },
    'sahayata-desk': {
      x: 155,
      y: 168,
      subHi: 'सहायता व मार्गदर्शन',
      subEn: 'Staff Assistance',
    },
  };

  return (
    <section
      id="wayfinding"
      aria-label="Verified Hospital Locations"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900">
          {language === 'hi'
            ? 'अस्पताल की प्रमाणित जगहें (Ground Floor)'
            : 'Verified Hospital Locations (Ground Floor)'}
        </h2>
        <p className="mt-0.5 text-sm text-slate-600">
          {language === 'hi'
            ? 'रजिस्ट्रेशन काउंटर से हरी लाइन के अनुसार ब्लॉक A, कमरा 114 (पैथोलॉजी लैब) का रास्ता दिखाया गया है।'
            : 'Verified Ground Floor path from Registration Counter along the green floor line to Block A, Room 114.'}
        </p>
      </div>

      {/* Verified Ground Floor Diagram (No invented rooms or lifts) */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        <svg
          viewBox="0 0 520 256"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Verified Ground Floor layout: Main Gate, Registration Counter, Pathology Lab (Block A Room 114), and Help Desk"
        >
          <rect
            x="16"
            y="16"
            width="488"
            height="224"
            rx="14"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="2"
          />

          {/* Main Entrance Origin */}
          <g transform="translate(30, 92)">
            <rect width="92" height="48" rx="8" fill="#0F172A" />
            <text
              x="46"
              y="22"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="700"
              textAnchor="middle"
            >
              {language === 'hi' ? 'मुख्य द्वार' : 'MAIN GATE'}
            </text>
            <text
              x="46"
              y="36"
              fill="#CBD5E1"
              fontSize="9.5"
              textAnchor="middle"
            >
              {language === 'hi' ? 'प्रवेश' : 'Entrance'}
            </text>
          </g>

          {/* Main Gate -> Registration Path */}
          {activeLocation.id === 'registration' && (
            <line
              x1="122"
              y1="116"
              x2="155"
              y2="116"
              stroke={activeColor}
              strokeWidth="3.5"
              strokeDasharray="6 4"
            />
          )}

          {/* Green Floor Line: Registration Counter -> Block A, Room 114 */}
          <line
            x1="289"
            y1="116"
            x2="355"
            y2="116"
            stroke="#15803D"
            strokeWidth={activeLocation.id === 'pathology-lab' ? '4.5' : '2.5'}
            strokeDasharray={activeLocation.id === 'pathology-lab' ? '7 5' : undefined}
          />

          {verifiedLocations.map((loc) => {
            const coords = nodeCoords[loc.id];
            if (!coords) return null;
            const isActive = loc.id === activeLocation.id;
            const nodeColor = ZONE_STROKE[loc.floorLineColor] ?? '#0F766E';
            const label =
              language === 'hi' ? loc.shortNameHi : loc.shortNameEn;

            return (
              <g
                key={loc.id}
                transform={`translate(${coords.x}, ${coords.y})`}
                onClick={() => onSelectLocation(loc)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={loc.nameEn}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectLocation(loc);
                  }
                }}
              >
                <rect
                  width="134"
                  height="64"
                  rx="10"
                  fill={isActive ? nodeColor : '#F8FAFC'}
                  stroke={isActive ? nodeColor : '#CBD5E1'}
                  strokeWidth={isActive ? '2.5' : '1.5'}
                />
                <text
                  x="67"
                  y="27"
                  fill={isActive ? '#FFFFFF' : '#0F172A'}
                  fontSize="12"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {label}
                </text>
                <text
                  x="67"
                  y="45"
                  fill={isActive ? '#E2E8F0' : '#475569'}
                  fontSize="10"
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {language === 'hi' ? coords.subHi : coords.subEn}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Verified Destination Details */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base font-semibold text-slate-900">
              {language === 'hi'
                ? activeLocation.nameHi
                : activeLocation.nameEn}
            </h3>
          </div>
          {activeLocation.block && activeLocation.room && (
            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
              {activeLocation.block} · {activeLocation.room}
            </span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-700">
          {activeLocation.floorLineHi && (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
              <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
              {language === 'hi'
                ? activeLocation.floorLineHi
                : activeLocation.floorLineEn}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Compass className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
            {language === 'hi'
              ? activeLocation.landmarksHi
              : activeLocation.landmarksEn}
          </span>
        </div>
      </div>

      {/* Directory List */}
      <div className="mt-4 flex flex-wrap gap-2">
        {HOSPITAL_LOCATIONS.map((loc) => {
          const isSelected = loc.id === activeDestinationId;
          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => onSelectLocation(loc)}
              className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isSelected
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-600 hover:text-slate-950'
              }`}
            >
              {language === 'hi' ? loc.shortNameHi : loc.shortNameEn}
              {loc.directionsVerified && loc.block && loc.room ? (
                <span className="ml-1.5 font-mono opacity-85">
                  · {loc.block}, {loc.room}
                </span>
              ) : !loc.directionsVerified ? (
                <span className="ml-1.5 opacity-75">
                  {language === 'hi' ? '· हेल्प डेस्क से पूछें' : '· Ask Help Desk'}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
