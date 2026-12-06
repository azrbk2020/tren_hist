import React from 'react';

interface Props {
  mapKey: string;
}

export const HistoricalMapSvg: React.FC<Props> = ({ mapKey }) => {
  if (mapKey === 'ancient_rus') {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F1EA] dark:bg-slate-900/80 p-4">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Схема: Путь «из варяг в греки» и Древняя Русь (IX–XI вв.)</span>
          <span>Учебная картосхема</span>
        </div>
        <svg viewBox="0 0 560 320" className="w-full h-auto max-h-72 rounded-lg bg-[#EAE4D7] dark:bg-slate-950">
          {/* Seas */}
          <path d="M0 0 H155 Q130 65 95 72 L0 65 Z" fill="#C7D9E8" />
          <path d="M210 270 Q320 245 450 265 L480 320 H185 Z" fill="#C7D9E8" />
          <text x="20" y="34" fontSize="11" fill="#334E68" fontWeight="600">Балтийское море</text>
          <text x="290" y="302" fontSize="11" fill="#334E68" fontWeight="600">Чёрное море</text>

          {/* Rivers: Volkhov -> Lovat -> Dnieper */}
          <path d="M135 52 C165 75, 175 110, 195 135 C220 165, 255 185, 270 215 C285 245, 290 265, 295 275" fill="none" stroke="#3B82F6" strokeWidth="3.5" strokeDasharray="6 3" />
          {/* Volga branch */}
          <path d="M235 120 C295 115, 365 125, 435 160" fill="none" stroke="#60A5FA" strokeWidth="2.5" />

          {/* Route arrows */}
          <path d="M128 45 L178 96 L212 150 L264 206 L288 262" fill="none" stroke="#991B1B" strokeWidth="2" strokeDasharray="4 4" />

          {/* Cities */}
          <circle cx="176" cy="96" r="7" fill="#991B1B" stroke="#FFFFFF" strokeWidth="2" />
          <text x="190" y="99" fontSize="12" fontWeight="700" fill="#111827">[1] Новгород</text>

          <circle cx="215" cy="148" r="5" fill="#1E3A5F" stroke="#FFFFFF" strokeWidth="1.5" />
          <text x="226" y="152" fontSize="11" fill="#1F2937">Смоленск</text>

          <circle cx="264" cy="206" r="7" fill="#991B1B" stroke="#FFFFFF" strokeWidth="2" />
          <text x="278" y="210" fontSize="12" fontWeight="700" fill="#111827">[2] Киев</text>

          <circle cx="265" cy="306" r="5" fill="#1E3A5F" stroke="#FFFFFF" strokeWidth="1.5" />
          <text x="150" y="308" fontSize="11" fill="#1F2937">Константинополь (Царьград)</text>

          {/* Legend box */}
          <rect x="372" y="16" width="172" height="68" rx="6" fill="#FFFFFF" fillOpacity="0.92" stroke="#CBD5E1" />
          <line x1="384" y1="36" x2="412" y2="36" stroke="#991B1B" strokeWidth="2" strokeDasharray="4 4" />
          <text x="420" y="40" fontSize="10" fill="#334155">Путь «из варяг в греки»</text>
          <circle cx="398" cy="58" r="5" fill="#991B1B" />
          <text x="412" y="62" fontSize="10" fill="#334155">Ключевые центры [1], [2]</text>
        </svg>
      </div>
    );
  }

  if (mapKey === 'northern_war') {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F1EA] dark:bg-slate-900/80 p-4">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Схема: Северная война (1700–1721 гг.)</span>
          <span>Учебная картосхема</span>
        </div>
        <svg viewBox="0 0 560 320" className="w-full h-auto max-h-72 rounded-lg bg-[#EAE4D7] dark:bg-slate-950">
          <path d="M0 0 H230 Q200 78 130 96 L0 85 Z" fill="#C7D9E8" />
          <text x="20" y="40" fontSize="11" fill="#334E68" fontWeight="600">Балтийское море</text>

          {/* Swedish advance toward Ukraine */}
          <path d="M120 95 C150 135, 195 165, 240 198 C275 224, 305 245, 326 266" fill="none" stroke="#B91C1C" strokeWidth="2.5" strokeDasharray="5 4" />
          {/* Russian campaign */}
          <path d="M350 132 L265 182 L326 266" fill="none" stroke="#1E3A5F" strokeWidth="2.5" />

          {/* Cities & Battles */}
          <circle cx="176" cy="72" r="6" fill="#1E3A5F" stroke="#FFF" strokeWidth="2" />
          <text x="188" y="75" fontSize="11" fontWeight="700" fill="#111827">Санкт-Петербург (1703)</text>

          <circle cx="144" cy="86" r="5" fill="#475569" stroke="#FFF" strokeWidth="1.5" />
          <text x="72" y="106" fontSize="10" fill="#1F2937">Нарва (1700)</text>

          <circle cx="242" cy="182" r="5" fill="#1E3A5F" stroke="#FFF" strokeWidth="1.5" />
          <text x="172" y="176" fontSize="10" fill="#1F2937">Лесная (1708)</text>

          <circle cx="350" cy="132" r="6" fill="#1E3A5F" stroke="#FFF" strokeWidth="2" />
          <text x="362" y="135" fontSize="11" fontWeight="700" fill="#111827">Москва</text>

          {/* Battle [3] Poltava */}
          <circle cx="326" cy="266" r="8" fill="#B91C1C" stroke="#FFF" strokeWidth="2" />
          <text x="340" y="270" fontSize="12" fontWeight="700" fill="#991B1B">[3] Сражение 27.06.1709</text>

          <rect x="372" y="16" width="172" height="62" rx="6" fill="#FFFFFF" fillOpacity="0.92" stroke="#CBD5E1" />
          <line x1="384" y1="36" x2="412" y2="36" stroke="#B91C1C" strokeWidth="2.5" strokeDasharray="5 4" />
          <text x="418" y="40" fontSize="10" fill="#334155">Поход Карла XII</text>
          <line x1="384" y1="58" x2="412" y2="58" stroke="#1E3A5F" strokeWidth="2.5" />
          <text x="418" y="62" fontSize="10" fill="#334155">Действия армии Петра I</text>
        </svg>
      </div>
    );
  }

  if (mapKey === 'war_1812') {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F1EA] dark:bg-slate-900/80 p-4">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
          <span>Схема: Отечественная война 1812 года</span>
          <span>Учебная картосхема</span>
        </div>
        <svg viewBox="0 0 560 320" className="w-full h-auto max-h-72 rounded-lg bg-[#EAE4D7] dark:bg-slate-950">
          {/* Napoleon advance */}
          <path d="M55 150 L175 150 L290 135 L395 110" fill="none" stroke="#B91C1C" strokeWidth="3" />
          {/* Russian maneuver [2] */}
          <path d="M395 110 L445 162 L370 198 L295 182 L180 176" fill="none" stroke="#1E3A5F" strokeWidth="3" strokeDasharray="6 3" />

          <circle cx="175" cy="150" r="6" fill="#1E3A5F" stroke="#FFF" strokeWidth="2" />
          <text x="145" y="138" fontSize="11" fontWeight="600" fill="#111827">Смоленск</text>

          <circle cx="315" cy="128" r="6" fill="#B91C1C" stroke="#FFF" strokeWidth="2" />
          <text x="275" y="114" fontSize="11" fontWeight="600" fill="#111827">Бородино (26.08)</text>

          <circle cx="395" cy="110" r="7" fill="#1E3A5F" stroke="#FFF" strokeWidth="2" />
          <text x="408" y="114" fontSize="12" fontWeight="700" fill="#111827">Москва</text>

          <circle cx="370" cy="198" r="8" fill="#1E3A5F" stroke="#FFF" strokeWidth="2" />
          <text x="384" y="202" fontSize="12" fontWeight="700" fill="#1E3A5F">[2] Лагерь на Калужской дороге</text>

          <circle cx="295" cy="182" r="5" fill="#475569" stroke="#FFF" strokeWidth="1.5" />
          <text x="228" y="205" fontSize="10" fill="#334155">Малоярославец</text>
        </svg>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F1EA] dark:bg-slate-900/80 p-4">
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
        <span>Схема: Коренной перелом в Великой Отечественной войне (1942–1943 гг.)</span>
        <span>Учебная картосхема</span>
      </div>
      <svg viewBox="0 0 560 320" className="w-full h-auto max-h-72 rounded-lg bg-[#EAE4D7] dark:bg-slate-950">
        {/* Volga River */}
        <path d="M440 20 C445 90, 420 155, 430 220 C435 260, 455 295, 470 315" fill="none" stroke="#3B82F6" strokeWidth="4" />
        <text x="448" y="55" fontSize="11" fill="#1D4ED8" fontWeight="600">р. Волга</text>

        {/* Front bulge [2] Kursk */}
        <path d="M210 60 L235 120 L180 155 L245 190 L330 235 L425 225" fill="none" stroke="#B91C1C" strokeWidth="2.5" strokeDasharray="5 4" />
        {/* Soviet counteroffensives */}
        <path d="M405 190 C385 215, 395 255, 425 248" fill="none" stroke="#1E3A5F" strokeWidth="3" />
        <path d="M245 112 L190 135 M255 192 L195 170" fill="none" stroke="#1E3A5F" strokeWidth="3" />

        <circle cx="215" cy="150" r="8" fill="#B91C1C" stroke="#FFF" strokeWidth="2" />
        <text x="72" y="154" fontSize="12" fontWeight="700" fill="#111827">[2] Выступ (июль 1943)</text>

        <circle cx="426" cy="226" r="8" fill="#991B1B" stroke="#FFF" strokeWidth="2" />
        <text x="275" y="274" fontSize="12" fontWeight="700" fill="#991B1B">[1] Кольцо окружения (ноябрь 1942 – фев. 1943)</text>
      </svg>
    </div>
  );
};
