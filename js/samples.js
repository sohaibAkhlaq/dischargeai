// samples.js — Clinical note samples for demo

const SAMPLES = {
  cardiac: `Pt: Male, 67yo, MRN: 4421987. Admitted 18/05/26 with acute decompensated heart failure. 
Background: known ischaemic heart disease, AF, T2DM, CKD stage 3.

Echo on 19/05 shows EF 30% (previously 45% 2022), severe MR, dilated LV.
Started IV furosemide 80mg BD on admission — good diuresis achieved (~2L/day).
Transitioned to oral furosemide 80mg OD on day 3. Ramipril 2.5mg OD initiated.
Warfarin continued — INR 2.4 on discharge. Digoxin 125mcg OD continued.

BNP 1800 on admission, repeat 650 on day 3. Troponins x2 negative.
FBC and U&Es sent this morning — results pending. eGFR was 42 on admission.

Discharged today 22/05/26. Lives alone — son lives abroad, checks in by phone.
No formal carer. Patient is independent with ADLs but deconditioned.

Referred to cardiology OPD — urgent appointment requested within 2 weeks.
GP to check renal function + electrolytes in 7 days due to new ACEi + diuretic.
Repeat echo in 3 months. Dietitian referral for fluid restriction counselling.
DVLA to be notified — not driving until cardiology review.
Patient counselled re: daily weight monitoring, fluid restriction 1.5L/day.
Smoking cessation leaflets given (20/day smoker).`,

  ortho: `Pt: Female, 60yo. Right total knee replacement 18/05/26. Consultant: Mr. Patel.

Procedure: cemented right TKR under spinal anaesthesia. No complications intraoperatively. EBL approx 250ml. No transfusion required.

Post-op recovery straightforward. Physio review days 1 and 2 — patient mobilising with frame, stairs achieved day 2. Pain well controlled with regular analgesia.

Wound: clean, dry, no signs of infection on discharge.
Discharged 22/05/26 — day 4 post op.

DISCHARGE MEDICATIONS:
- Co-codamol 30/500 QDS PRN (2 week supply)
- Naproxen 500mg BD with food (2 week course, to stop if GI upset)
- Lansoprazole 15mg OD (gastro protection while on NSAIDs)
- Rivaroxaban 10mg OD for 14 days (VTE prophylaxis)

FOLLOW-UP:
- District nurse to remove staples day 10-12
- GP review at 6 weeks post-op
- Physiotherapy: community physio referral made, appointment within 2 weeks
- If redness/swelling/discharge at wound — A&E immediately

Patient lives with spouse. Independent. No concerns.
Red flag symptoms discussed verbally and written leaflet given.`,

  messy: `John ??? (think it's Dawson?) elderly male, adm via A&E chest pain. query ACS vs MSK.
DOB unclear — think early 70s?? 

Troponins x2 neg (8h apart). ECG — some ST changes in V2-3? cardio reviewed bedside said probably ok to discharge, ? stress test outpatient.

Meds on admission: aspirin (he says he takes it), metformin ??? dose, some BP tablet — name unknown, patient didn't bring meds list.

On discharge: aspirin 75mg started (or was it 150? registrar said 75 but nurse notes say 150). Atorvastatin 40mg added. GTN spray given.

Follow up: GP within a week or two. Bloods not all back — cholesterol pending I think, and maybe HbA1c.

Social: lives alone. Elderly. No carer mentioned. Spoke to someone on the phone (family?) — wasn't clear who.

Disch today approx midday. No physio review done.`
};

function loadSample(key) {
  const el = document.getElementById('notes-input');
  el.value = SAMPLES[key];
  updateCharCount();
  el.focus();
  el.style.borderColor = 'rgba(0,229,195,0.4)';
  setTimeout(() => el.style.borderColor = '', 1000);
}

function updateCharCount() {
  const len = document.getElementById('notes-input').value.length;
  document.getElementById('char-count').textContent = len.toLocaleString() + ' characters';
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('notes-input').addEventListener('input', updateCharCount);
});
