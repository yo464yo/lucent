import { NemsisData } from '../types';

export function generateNemsisXml(data: NemsisData): string {
  const now = new Date().toISOString();

  // Helper to safely escape XML
  const escapeXml = (unsafe: string) => {
    if (!unsafe) return '';
    return unsafe.replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
        default: return c;
      }
    });
  };

  // Format timeline into narrative since NEMSIS doesn't have a direct "timeline" array
  // outside of specific procedures/medications which require strict coding.
  let timelineText = '';
  if (data.timeline && data.timeline.length > 0) {
    timelineText = '\n\nTimeline of Events:\n' + data.timeline.map(t => `[${t.time}] ${t.type}: ${t.description}`).join('\n');
  }
  const fullNarrative = escapeXml((data.eNarrative?.narrative || '') + timelineText);

  // Generate a basic NEMSIS v3.5.0 compliant XML structure
  return `<?xml version="1.0" encoding="UTF-8"?>
<EMSDataSet xmlns="http://www.nemsis.org" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.nemsis.org http://www.nemsis.org/media/nemsis_v3/release-3.5.0/XSDs/NEMSIS_XSDs/EMSDataSet_v3.xsd">
  <Header>
    <DemographicGroup>
      <dAgency.01>00000</dAgency.01>
      <dAgency.02>00000</dAgency.02>
      <dAgency.04>ST</dAgency.04>
    </DemographicGroup>
  </Header>
  <PatientCareReport>
    <eRecord>
      <eRecord.01>PCR-${Date.now()}</eRecord.01>
      <eRecord.SoftwareApplicationGroup>
        <eRecord.02>Lucent EMS Documenter</eRecord.02>
        <eRecord.03>Lucent Web App</eRecord.03>
        <eRecord.04>1.0</eRecord.04>
      </eRecord.SoftwareApplicationGroup>
    </eRecord>
    <eDispatch>
      <eDispatch.01>${escapeXml(data.eDispatch?.dispatchReason)}</eDispatch.01>
    </eDispatch>
    <eTimes>
      <eTimes.03>${escapeXml(data.eTimes?.unitNotified)}</eTimes.03>
      <eTimes.05>${escapeXml(data.eTimes?.unitEnRoute)}</eTimes.05>
      <eTimes.06>${escapeXml(data.eTimes?.unitArrivedOnScene)}</eTimes.06>
      <eTimes.07>${escapeXml(data.eTimes?.arrivedAtPatient)}</eTimes.07>
      <eTimes.09>${escapeXml(data.eTimes?.unitLeftScene)}</eTimes.09>
      <eTimes.11>${escapeXml(data.eTimes?.patientArrivedAtDestination)}</eTimes.11>
    </eTimes>
    <ePatient>
      <ePatient.PatientNameGroup>
        <ePatient.02>${escapeXml(data.ePatient?.lastName)}</ePatient.02>
        <ePatient.03>${escapeXml(data.ePatient?.firstName)}</ePatient.03>
      </ePatient.PatientNameGroup>
      ${data.ePatient?.address ? `<ePatient.04>${escapeXml(data.ePatient.address)}</ePatient.04>` : ''}
      <ePatient.AgeGroup>
        <ePatient.15>${escapeXml(data.ePatient?.age)}</ePatient.15>
        <ePatient.16>2516009</ePatient.16> <!-- 2516009 = Years -->
      </ePatient.AgeGroup>
      <ePatient.13>${escapeXml(data.ePatient?.gender)}</ePatient.13>
      <ePatient.14>${escapeXml(data.ePatient?.race)}</ePatient.14>
      <ePatient.17>${escapeXml(data.ePatient?.dob)}</ePatient.17>
    </ePatient>
    <eSituation>
      ${data.eSituation?.chiefComplaint ? `
      <eSituation.PatientComplaintGroup>
        <eSituation.04>${escapeXml(data.eSituation.chiefComplaint)}</eSituation.04>
      </eSituation.PatientComplaintGroup>` : ''}
      <eSituation.11>${escapeXml(data.eSituation?.primaryImpression)}</eSituation.11>
      <eSituation.12>${escapeXml(data.eSituation?.secondaryImpressions)}</eSituation.12>
    </eSituation>
    <eHistory>
      ${data.eHistory?.medicalHistory || data.eHistory?.surgicalHistory ? `
      <eHistory.MedicalSurgicalHistoryGroup>
        ${data.eHistory?.medicalHistory ? `<eHistory.08>${escapeXml(data.eHistory.medicalHistory)}</eHistory.08>` : ''}
        ${data.eHistory?.surgicalHistory ? `<eHistory.08>${escapeXml(data.eHistory.surgicalHistory)}</eHistory.08>` : ''}
      </eHistory.MedicalSurgicalHistoryGroup>` : ''}
      ${data.eHistory?.medicationAllergies ? `
      <eHistory.AllergyGroup>
        <eHistory.06>${escapeXml(data.eHistory.medicationAllergies)}</eHistory.06>
      </eHistory.AllergyGroup>` : ''}
      ${data.eHistory?.currentMedications ? `
      <eHistory.CurrentMedsGroup>
        <eHistory.12>${escapeXml(data.eHistory.currentMedications)}</eHistory.12>
      </eHistory.CurrentMedsGroup>` : ''}
    </eHistory>
    ${(Array.isArray(data.eVitals) ? data.eVitals : (data.eVitals ? [data.eVitals] : [])).map(vitals => `
    <eVitals>
      <eVitals.VitalGroup>
        <eVitals.01>${escapeXml(vitals.time) || now}</eVitals.01>
        <eVitals.BloodPressureGroup>
          <eVitals.06>${escapeXml(vitals.sbp)}</eVitals.06>
          <eVitals.07>${escapeXml(vitals.dbp)}</eVitals.07>
        </eVitals.BloodPressureGroup>
        <eVitals.HeartRateGroup>
          <eVitals.10>${escapeXml(vitals.hr)}</eVitals.10>
        </eVitals.HeartRateGroup>
        <eVitals.12>${escapeXml(vitals.spo2)}</eVitals.12>
        <eVitals.14>${escapeXml(vitals.rr)}</eVitals.14>
        <eVitals.16>${escapeXml(vitals.etco2)}</eVitals.16>
        <eVitals.18>${escapeXml(vitals.bgl)}</eVitals.18>
        <eVitals.24>${escapeXml(vitals.temp)}</eVitals.24>
        <eVitals.26>${escapeXml(vitals.avpu)}</eVitals.26>
        <eVitals.PainScaleGroup>
          <eVitals.27>${escapeXml(vitals.painScale)}</eVitals.27>
        </eVitals.PainScaleGroup>
        <eVitals.CardiacRhythmGroup>
          <eVitals.03>${escapeXml(vitals.ecgRhythm)}</eVitals.03>
        </eVitals.CardiacRhythmGroup>
        <eVitals.GlasgowScoreGroup>
          <eVitals.19>${escapeXml(vitals.gcsEye)}</eVitals.19>
          <eVitals.20>${escapeXml(vitals.gcsVerbal)}</eVitals.20>
          <eVitals.21>${escapeXml(vitals.gcsMotor)}</eVitals.21>
          <eVitals.23>${escapeXml(vitals.gcsTotal)}</eVitals.23>
        </eVitals.GlasgowScoreGroup>
      </eVitals.VitalGroup>
    </eVitals>`).join('')}
    <eExam>
      <eExam.AssessmentGroup>
        <eExam.03>3503015</eExam.03> <!-- 3503015 = Head to Toe -->
        ${data.eExam?.head ? `<eExam.HeadGroup><eExam.05>${escapeXml(data.eExam.head)}</eExam.05></eExam.HeadGroup>` : ''}
        ${data.eExam?.neck ? `<eExam.NeckGroup><eExam.07>${escapeXml(data.eExam.neck)}</eExam.07></eExam.NeckGroup>` : ''}
        ${data.eExam?.chest ? `<eExam.ChestGroup><eExam.08>${escapeXml(data.eExam.chest)}</eExam.08></eExam.ChestGroup>` : ''}
        ${data.eExam?.abdomen ? `<eExam.AbdomenGroup><eExam.10>${escapeXml(data.eExam.abdomen)}</eExam.10></eExam.AbdomenGroup>` : ''}
        ${data.eExam?.pelvis ? `<eExam.PelvisGroup><eExam.11>${escapeXml(data.eExam.pelvis)}</eExam.11></eExam.PelvisGroup>` : ''}
        ${data.eExam?.extremities ? `<eExam.ExtremityGroup><eExam.13>${escapeXml(data.eExam.extremities)}</eExam.13></eExam.ExtremityGroup>` : ''}
        ${data.eExam?.neuro ? `<eExam.NeurologicalGroup><eExam.16>${escapeXml(data.eExam.neuro)}</eExam.16></eExam.NeurologicalGroup>` : ''}
      </eExam.AssessmentGroup>
    </eExam>
    <eNarrative>
      <eNarrative.01>${fullNarrative}</eNarrative.01>
    </eNarrative>
  </PatientCareReport>
</EMSDataSet>`;
}
