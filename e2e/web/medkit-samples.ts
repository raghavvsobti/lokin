/** Sample cabinets for the Med kit flows. Test data only: nothing under src/ imports it. Doses stay blank (HS-1). */
const NAMES: [string, string][] = [
  ['Acetaminophen 500 mg', 'Fever, headache'], ['Activated charcoal', 'Gas'], ['ALLERGY RELIEF', 'ALLERGY'], ['Aloe vera gel', 'Sunburn'], ['Antacid chewable', 'Acidity'], ['Anti-itch cream', 'Itching, insect bites'], ['ANTISEPTIC LIQUID', 'CUTS, WOUNDS'], ['Artificial tears', 'Dry eyes'],
  ['Aspirin 300 mg', 'Pain'], ['BANDAGE ROLL', 'CUTS'], ['Bisacodyl', 'Constipation'], ['Burn gel', 'Burns'], ['Calamine lotion', 'Itching, sunburn'], ['Cetirizine', 'Allergy, runny nose'], ['Chest rub', 'Cold, blocked nose'], ['Clotrimazole cream', 'Fungal infection'],
  ['Cold and flu day tablets with a very long name printed across the whole front of the box', 'Cold, flu, fever, headache, blocked nose and sore throat'], ['COLD SORE CREAM', 'COLD SORES'], ['Cotton wool', 'Wounds'], ['COUGH SYRUP DRY', 'DRY COUGH'], ['Cough syrup wet', 'Cough with phlegm'], ['Diclofenac gel', 'Muscle pain, back pain'], ['Digestive enzyme', 'Indigestion'], ['Dimenhydrinate', 'Motion sickness'],
  ['Ear drops', 'Ear wax'], ['Electrolyte sachets', 'Dehydration'], ['Esomeprazole', 'Acidity, heartburn'], ['EYE WASH', 'EYES'], ['Fexofenadine', 'Allergy'], ['Fibre powder', 'Constipation'], ['Folic acid', 'Supplement'], ['Gauze pads', 'Wounds'],
  ['Ginger tablets', 'Nausea'], ['Glycerin suppository', 'Constipation'], ['HEADACHE BALM', 'HEADACHE'], ['Heat patch', 'Back pain, period pain'], ['Hydrocortisone cream', 'Itching, rash'], ['Hydrogen peroxide', 'Wounds'], ['IBUPROFEN 400', 'PAIN, FEVER'], ['Ibuprofen gel', 'Muscle pain'],
  ['Insect repellent', 'Insect bites'], ['Iron tablets', 'Supplement'], ['Isopropyl alcohol', 'Cleaning'], ['KT tape', 'Sprains'], ['Lactase tablets', 'Indigestion'], ['Lidocaine patch', 'Back pain'], ['Lip balm medicated', 'Dry lips'], ['Loperamide', 'Loose motion'],
  ['LORATADINE', 'ALLERGY'], ['Lozenges honey', 'Sore throat'], ['Lozenges menthol', 'Sore throat, cough'], ['Magnesium', 'Supplement'], ['Mefenamic acid', 'Period pain'], ['Melatonin', 'Sleep'], ['Mouth ulcer gel', 'Mouth ulcers'], ['Mouthwash', 'Sore gums'],
  ['Multivitamin', 'Supplement'], ['Muscle spray', 'Muscle pain, sprains'], ['Naproxen', 'Pain'], ['Nasal saline', 'Blocked nose'], ['NASAL SPRAY', 'BLOCKED NOSE'], ['Omega 3', 'Supplement'], ['Omeprazole', 'Acidity, heartburn'], ['ORAL REHYDRATION SALTS', 'DEHYDRATION'],
  ['Oxymetazoline', 'Blocked nose'], ['Pantoprazole', 'Acidity'], ['Paper tape', 'Wounds'], ['PARACETAMOL SYRUP', 'FEVER'], ['Peppermint oil capsules', 'Gas, stomach pain'], ['Petroleum jelly', 'Dry skin'], ['Plasters assorted', 'Cuts'], ['Pollen barrier balm', 'Allergy'],
  ['POVIDONE IODINE', 'CUTS, WOUNDS'], ['Probiotic', 'Loose motion'], ['Pseudoephedrine', 'Blocked nose'], ['Psyllium husk', 'Constipation'], ['Saline eye drops', 'Dry eyes'], ['Senna', 'Constipation'], ['Silver sulfadiazine', 'Burns'], ['Simethicone', 'Gas'],
  ['Sleep aid', 'Sleep'], ['SPRAIN BANDAGE', 'SPRAINS'], ['Steam inhaler capsules', 'Blocked nose'], ['Sumatriptan', 'Migraine'], ['Sunscreen', 'Sunburn'], ['Terbinafine cream', 'Fungal infection'], ['THERMOMETER STRIPS', ''], ['Throat spray', 'Sore throat'],
  ['Tooth gel', 'Toothache'], ['Travel sickness bands', 'Motion sickness'], ['Triple antibiotic ointment', 'Cuts'], ['Vapour plug refills', 'Blocked nose'], ['Vitamin B12', 'Supplement'], ['Vitamin C', 'Supplement'], ['Vitamin D3', 'Supplement'], ['Wart remover', 'Warts'],
  ['Witch hazel', 'Bruises'], ['WOUND SPRAY', 'WOUNDS'], ['Xylometazoline', 'Blocked nose'], ['Zinc', 'Supplement'],
];

const day = (at: Date) => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;

/** The first `n` of a mixed-up cabinet: some expired, some expiring, some low, some with no date, most in date. */
export function cabinet(n: number): { meds: Record<string, unknown>[]; doses: unknown[] } {
  const today = new Date();
  const inDays = (k: number) => day(new Date(today.getFullYear(), today.getMonth(), today.getDate() + k));
  const monthEnd = (k: number) => day(new Date(today.getFullYear(), today.getMonth() + k + 1, 0));
  // A fixed shuffle, so the saved order is as mixed as a real one.
  const order = NAMES.map((_, i) => (i * 37) % NAMES.length).slice(0, n);
  const meds = order.map((at, i) => {
    const [name, purpose] = NAMES[at]!;
    const kind = i % 20;
    const expiry = kind === 3 || kind === 11 ? monthEnd(-2 - (i % 5)) : kind === 7 ? inDays(3 + (i % 25)) : kind === 15 ? null : monthEnd(3 + ((i * 7) % 40));
    return {
      id: `sample-${i}`, createdAt: 1_790_000_000_000 + i * 60_000, updatedAt: 1_790_000_000_000 + i * 60_000, deletedAt: null,
      name, purpose, symptoms: [], ingredients: name.startsWith('Acetaminophen') ? ['paracetamol'] : [], dose: '', gapHours: null, gapText: '', maxDoses: null, maxDayText: '', food: 'Either', warnings: '',
      expiry, expiryPrecision: kind === 7 ? 'day' : 'month', stock: kind === 5 ? 2 : kind % 3 === 0 ? 12 : null, unit: 'tablets', lowMark: 3, prescribed: false, course: null, when: '', remindTimes: [], labelPhoto: null,
    };
  });
  return { meds, doses: [] };
}
