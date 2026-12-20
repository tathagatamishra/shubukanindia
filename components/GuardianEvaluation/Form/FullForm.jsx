"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { useGuardianAuth } from "../Context/GuardianAuthContext";
import { FiChevronDown, FiDownload } from "react-icons/fi";
import { StatusBadge, SectionHeading } from "../UI/Basics";
import Sheet from "../UI/Sheet";
import { Page } from "../UI/GefNav";
import { downloadFormPdfByRole } from "../UI/downloadPdf";
import { Field, TextInput, TextArea, Select, Chips, Checklist, YesNoCard, YesNoItem, DailyOrBeforeExam, ReadOnlyProvider } from "../UI/FormFields";
import BeltRankSelect from "../UI/BeltRankSelect";
import { emptyEvaluationForm, mergeIntoDefaults } from "./emptyForm";
import { useEditWindowTime } from "./useEditWindowTime";
import { bi } from "../i18n/labels";

const TRAINING_AREAS = [bi("kihon"), bi("kata"), bi("idoKihon"), bi("kumite"), bi("theory")];
const TRAINING_NEEDED = [
  bi("dojoTraining"),
  bi("districtCamp"),
  bi("stateCamp"),
  bi("nationalCamp"),
  bi("seminar"),
  bi("internationalSession"),
];

const sectionHeadingId = (section) => `evaluation-section-${section}`;
const getAnswer = (data, path) => path.split(".").reduce((value, key) => value?.[key], data);

function groupMissingAnswers(data, fields) {
  const sections = new Map();
  for (const { section, path, label, when } of fields) {
    if (when && getAnswer(data, when.path) !== when.value) continue;
    const answer = getAnswer(data, path);
    if (answer == null || (typeof answer === "string" && !answer.trim()) || (Array.isArray(answer) && !answer.length)) {
      if (!sections.has(section)) sections.set(section, []);
      sections.get(section).push(label);
    }
  }
  return sections;
}

// In a submitted form each section opens and closes; the first is open.
function FormSection({ id, title, instruction, readOnly, missing, children }) {
  const heading = (
    <SectionHeading id={sectionHeadingId(id)} title={title} instruction={instruction} missingFields={missing} first={id === "student" || readOnly} />
  );
  if (readOnly) {
    return (
      <details className="g-collapse" open={id === "student"}>
        <summary>
          <span className="g-grow">{heading}</span>
          <FiChevronDown className="g-chevron" size={20} aria-hidden="true" />
        </summary>
        <div className="g-collapse__body">{children}</div>
      </details>
    );
  }
  return (
    <>
      {heading}
      {children}
    </>
  );
}

export default function FullForm({ learnerId, windowId }) {
  const { authHeader } = useGuardianAuth();
  const { addToast } = useToast();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState(emptyEvaluationForm());
  const [status, setStatus] = useState("pending");
  const [editableUntil, setEditableUntil] = useState(null);
  const [learner, setLearner] = useState(null);
  const [draftSavedModalOpen, setDraftSavedModalOpen] = useState(false);
  const [missingFields, setMissingFields] = useState([]);
  const [windowTitle, setWindowTitle] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [formId, setFormId] = useState(null);
  const [nowSection, setNowSection] = useState("student");
  const now = useEditWindowTime([editableUntil]);
  const readOnly = status === "submitted" && !(now < Date.parse(editableUntil));
  const missingBySection = groupMissingAnswers(data, missingFields);
  const isEditing = status === "submitted";
  const busy = saving || submitting;
  const formUrl = `/guardian/evaluation-form/${learnerId}/${windowId}`;

  useEffect(() => {
    const firstSection = missingFields[0]?.section;
    if (!firstSection) return;

    const heading = document.getElementById(sectionHeadingId(firstSection));
    heading?.scrollIntoView({ block: "start" });
    heading?.focus({ preventScroll: true });
  }, [missingFields]);

  useEffect(() => {
    setMissingFields([]);
    const load = async () => {
      try {
        // Loads the learner and the (learnerId, windowId) form independently
        // of whether the evaluation window is still open — the old approach
        // only looked inside /guardian/evaluation-window/active, so viewing
        // an already-submitted form after its window closed (the common
        // case for anything but a very recent submission) would fail with
        // "not open for this learner" even though the guardian is only
        // trying to *view* it, never fill or edit it. Any actual write
        // (draft save / finalize) is still fully guarded server-side.
        const [learnersRes, formsRes] = await Promise.all([
          shubukan_api.get("/guardian/learner", { headers: authHeader }),
          shubukan_api.get("/guardian/evaluation-form", { headers: authHeader }),
        ]);

        const learnerData = (learnersRes.data.data || []).find((l) => l._id === learnerId) || null;
        if (!learnerData) {
          addToast("Learner not found", "error");
          router.push("/guardian-evaluation");
          return;
        }
        setLearner(learnerData);

        const existingForm = (formsRes.data.data || []).find(
          (f) => f.learnerId === learnerId && f.windowId === windowId
        );

        // The evaluation's name, while it is still open.
        shubukan_api
          .get("/guardian/evaluation-window/active", { headers: authHeader })
          .then((res) => setWindowTitle((res.data.data || []).find(({ window }) => window._id === windowId)?.window.title || ""))
          .catch(() => {});

        let formData;
        if (existingForm) {
          setFormId(existingForm._id);
          formData = mergeIntoDefaults(existingForm);
          setStatus(existingForm.status);
          setEditableUntil(existingForm.editableUntil || null);
        } else {
          formData = emptyEvaluationForm();
          setStatus("pending");
          setEditableUntil(null);
        }

        // instructor/dojo are read-only fields sourced from the learner
        // record (guardian edits them via "Edit Learner" on the dashboard,
        // not here) — keep them in sync with the live learner on every load.
        formData = {
          ...formData,
          student: {
            ...formData.student,
            instructorName: learnerData.instructorName || "",
            dojoName: learnerData.dojoName || "",
          },
        };
        setData(formData);
      } catch (err) {
        addToast(err.response?.data?.message || "Could not load form", "error");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [learnerId, windowId]); // eslint-disable-line react-hooks/exhaustive-deps

  const s = data.student;
  const t = data.teacher;
  const tr = data.training;

  const patchStudent = (p) => setData((d) => ({ ...d, student: { ...d.student, ...p } }));
  const patchFood = (p) => setData((d) => ({ ...d, student: { ...d.student, food: { ...d.student.food, ...p } } }));
  const patchTimes = (p) =>
    setData((d) => ({ ...d, student: { ...d.student, food: { ...d.student.food, times: { ...d.student.food.times, ...p } } } }));
  const patchTeacher = (p) => setData((d) => ({ ...d, teacher: { ...d.teacher, ...p } }));
  const patchTraining = (p) => setData((d) => ({ ...d, training: { ...d.training, ...p } }));
  const patchTrainingNested = (key, p) =>
    setData((d) => ({ ...d, training: { ...d.training, [key]: { ...d.training[key], ...p } } }));

  const tiffins = s.food?.otherTiffinTimes || [];
  const setTiffin = (no, time) => {
    const others = tiffins.filter((tt) => tt.no !== no);
    patchFood({ otherTiffinTimes: [...others, { no, time }].sort((a, b) => a.no.localeCompare(b.no)) });
  };

  const saveForm = async () => {
    const { data: response } = await shubukan_api.put(formUrl, data, { headers: authHeader });
    setStatus(response.data.status);
    return response.data;
  };

  const saveDraft = async () => {
    if (busy) return;
    setSaving(true);
    try {
      await saveForm();
      setDraftSavedModalOpen(true);
    } catch (err) {
      addToast(err.response?.data?.message || "Could not save draft", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (busy || readOnly) return;
    setSubmitting(true);
    try {
      const savedForm = await saveForm();
      if (savedForm.status !== "submitted") {
        await shubukan_api.post(`${formUrl}/finalize`, {}, { headers: authHeader });
      }
      setMissingFields([]);
      addToast(savedForm.status === "submitted" ? "Changes saved" : "Form submitted successfully", "success");
      router.push("/guardian-evaluation/submissions");
    } catch (err) {
      const response = err.response?.data;
      const missing = response?.missingFields;
      if (missing?.length) {
        setMissingFields(response.missingFieldDetails || []);
        // Name a handful of the actual missing questions rather than just a
        // count — "37 field(s) missing" tells the guardian nothing about
        // where to look. Longer message, so it gets more time on screen too.
        const PREVIEW_COUNT = 4;
        const preview = missing.slice(0, PREVIEW_COUNT).join(", ");
        const rest = missing.length - PREVIEW_COUNT;
        addToast(
          `Please fill in: ${preview}${rest > 0 ? `, and ${rest} more required field${rest === 1 ? "" : "s"}` : ""}.`,
          "error",
          8000
        );
      } else {
        addToast(response?.message || (isEditing ? "Could not save changes" : "Could not submit form"), "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async () => {
    if (!formId) return;
    setDownloading(true);
    try {
      await downloadFormPdfByRole("guardian", formId, authHeader, `evaluation-${s.name || learner?.name || formId}.pdf`);
    } catch {
      addToast("Could not download PDF", "error");
    } finally {
      setDownloading(false);
    }
  };

  const SECTIONS = [
    ["student", bi("studentSectionTitle")],
    ["teacher", bi("teacherSectionTitle")],
    ["training", bi("trainingSectionTitle")],
    ["signature", bi("guardianSignature")],
  ];

  // Desktop side list: highlight the section being read (the last heading
  // above the top 40% of the screen).
  useEffect(() => {
    if (loading) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.4;
      let now = SECTIONS[0][0];
      SECTIONS.forEach(([key]) => {
        const el = document.getElementById(sectionHeadingId(key));
        if (el && el.getBoundingClientRect().top < line) now = key;
      });
      setNowSection(now);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [loading, readOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  const bar = readOnly
    ? {
        back: true,
        title: learner?.name || "Submitted form",
        tabs: true,
        right: (
          <button type="button" className="g-icon-btn g-icon-btn--verm" onClick={handleDownload} disabled={downloading || !formId} aria-label="Download PDF">
            <FiDownload size={22} />
          </button>
        ),
      }
    : { back: true, title: "Evaluation form", tabs: true, textSize: true };

  if (loading) {
    return (
      <Page bar={bar} width={960}>
        <div className="g-skeleton" style={{ height: 40, width: "60%" }} />
        <div className="g-skeleton" style={{ height: 320 }} />
      </Page>
    );
  }

  const yes = bi("yes");
  const no = bi("no");

  return (
    <Page bar={bar} width={960}>
      <div className="g-form-layout">
        <aside className="g-form-side" aria-label="Sections">
          <div className="g-stack" style={{ "--gap": "2px" }}>
            <p className="g-h2">{learner?.name}</p>
            {windowTitle ? <p className="g-small g-muted">{windowTitle}</p> : null}
          </div>
          <nav className="g-card g-card--flat g-section-index">
            {SECTIONS.map(([key, title], i) => (
              <a key={key} href={`#${sectionHeadingId(key)}`} className={nowSection === key ? "is-now" : ""} aria-current={nowSection === key ? "true" : undefined}>
                <span className="g-section-index__dot" aria-hidden="true">
                  {i + 1}
                </span>
                {title}
              </a>
            ))}
          </nav>
        </aside>

        <div className="g-form-main">
          {/* A submitted form already has the learner's name in the header. */}
          {!readOnly || windowTitle ? (
            <p className="g-form-who g-small g-muted" style={{ fontWeight: 500 }}>
              {readOnly ? windowTitle : [learner?.name, windowTitle].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          <div className="g-form-title">
            <h1 className="g-h1">{bi("formTitle")}</h1>
            <StatusBadge status={status} />
          </div>
          {readOnly ? (
            <p className="g-readonly-note">This form has been submitted and can no longer be edited. This is a read-only copy of what was submitted.</p>
          ) : null}

          <ReadOnlyProvider value={readOnly}>
            <fieldset disabled={readOnly || busy} aria-busy={busy} className="g-form-main" style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
              {/* ===== FOR STUDENTS ===== */}
              <FormSection readOnly={readOnly} missing={missingBySection.get("student")} id="student" title={bi("studentSectionTitle")} instruction={bi("yesNoInstruction")}>
                <Field label={bi("studentName")} htmlFor="f-name">
                  <TextInput id="f-name" value={s.name} onChange={(v) => patchStudent({ name: v })} placeholder={learner?.name} />
                </Field>
                <div className="g-split g-split--narrow-first">
                  <Field label={bi("age")} htmlFor="f-age">
                    <TextInput id="f-age" value={s.age} onChange={(v) => patchStudent({ age: v })} placeholder="e.g. 12" inputMode="numeric" />
                  </Field>
                  <Field label={bi("dob")} htmlFor="f-dob">
                    <TextInput id="f-dob" type="date" value={s.dob ? String(s.dob).slice(0, 10) : ""} onChange={(v) => patchStudent({ dob: v })} />
                  </Field>
                </div>
                <Field label={bi("currentRank")} htmlFor="f-rank">
                  <BeltRankSelect id="f-rank" value={s.currentRank} onChange={(v) => patchStudent({ currentRank: v })} />
                </Field>
                <dl className="g-info" style={{ margin: 0 }}>
                  <div>
                    <dt>{bi("instructor")}</dt>
                    <dd>{s.instructorName || "—"}</dd>
                  </div>
                  <div>
                    <dt>{bi("dojo")}</dt>
                    <dd>{s.dojoName || "—"}</dd>
                  </div>
                </dl>

                <Field label={bi("q1")} className="g-field--q">
                  <div className="g-split">
                    <Field label={bi("classOf")} htmlFor="f-class">
                      <TextInput id="f-class" value={s.classOf} onChange={(v) => patchStudent({ classOf: v })} />
                    </Field>
                    <Field label={bi("board")} htmlFor="f-board">
                      <TextInput id="f-board" value={s.board} onChange={(v) => patchStudent({ board: v })} />
                    </Field>
                  </div>
                </Field>
                <Field label={bi("q2")} htmlFor="f-study" className="g-field--q">
                  <TextInput id="f-study" value={s.studyTime} onChange={(v) => patchStudent({ studyTime: v })} placeholder="e.g. 3 hours" />
                </Field>
                <Field label={bi("q3")} className="g-field--q">
                  <DailyOrBeforeExam label={bi("q3")} value={s.karatePractice} onChange={(v) => patchStudent({ karatePractice: v })} />
                </Field>
                <Field label={bi("q4")} className="g-field--q">
                  <DailyOrBeforeExam label={bi("q4")} value={s.karateNotes} onChange={(v) => patchStudent({ karateNotes: v })} />
                </Field>
                <Field label={bi("q5")} htmlFor="f-arts" className="g-field--q">
                  <TextInput id="f-arts" value={s.otherArtsNames} onChange={(v) => patchStudent({ otherArtsNames: v })} />
                </Field>
                <Field label={bi("dailyPracticeTime")} className="g-field--q">
                  <DailyOrBeforeExam label={bi("dailyPracticeTime")} value={s.otherArtsPractice} onChange={(v) => patchStudent({ otherArtsPractice: v })} />
                </Field>
                <Field label={bi("q6")} htmlFor="f-exercise" className="g-field--q">
                  <TextInput id="f-exercise" value={s.physicalExerciseTime} onChange={(v) => patchStudent({ physicalExerciseTime: v })} placeholder="e.g. 30 min" />
                </Field>

                <YesNoCard>
                  <YesNoItem
                    question={bi("q7")}
                    value={s.screenDevice?.used}
                    onChange={(v) => patchStudent({ screenDevice: { ...s.screenDevice, used: v } })}
                    yesLabel={yes}
                    noLabel={no}
                  >
                    {s.screenDevice?.used ? (
                      <Field label="How?" className="g-field--q">
                        <div className="g-stack">
                          <Chips
                            label="How?"
                            value={s.screenDevice?.mode || null}
                            options={[
                              { value: "daily", label: bi("dailyMode") },
                              { value: "onlyIfNecessary", label: bi("onlyIfNecessary") },
                            ]}
                            onChange={(m) =>
                              patchStudent({ screenDevice: m === "onlyIfNecessary" ? { ...s.screenDevice, mode: m, duration: "" } : { ...s.screenDevice, mode: m } })
                            }
                          />
                          {s.screenDevice?.mode === "daily" ? (
                            <TextInput
                              placeholder="e.g. 1 hour"
                              value={s.screenDevice?.duration}
                              onChange={(v) => patchStudent({ screenDevice: { ...s.screenDevice, duration: v } })}
                              aria-label="How long each day"
                            />
                          ) : null}
                        </div>
                      </Field>
                    ) : null}
                  </YesNoItem>
                </YesNoCard>

                <Field label={bi("q8")} htmlFor="f-sleep" className="g-field--q">
                  <TextInput id="f-sleep" value={s.sleep?.totalDuration} onChange={(v) => patchStudent({ sleep: { ...s.sleep, totalDuration: v } })} placeholder="e.g. 8 hours" />
                </Field>
                <div className="g-split">
                  <Field label={bi("bedTime")} htmlFor="f-bed">
                    <TextInput id="f-bed" value={s.sleep?.bedTime} onChange={(v) => patchStudent({ sleep: { ...s.sleep, bedTime: v } })} placeholder="e.g. 9:30 PM" />
                  </Field>
                  <Field label={bi("afternoonSleep")} htmlFor="f-nap" optional>
                    <TextInput id="f-nap" value={s.sleep?.afternoonSleep} onChange={(v) => patchStudent({ sleep: { ...s.sleep, afternoonSleep: v } })} />
                  </Field>
                </div>

                <Field label={bi("q9")} hint="Both may be selected" className="g-field--q">
                  <Chips
                    label={bi("q9")}
                    allowClear
                    value={s.food?.type || null}
                    options={[
                      { value: "veg", label: bi("veg") },
                      { value: "nonveg", label: bi("nonveg") },
                    ]}
                    onChange={(v) => patchFood({ type: v })}
                  />
                </Field>
                <Field label={bi("q10")} className="g-field--q">
                  <div className="g-stack">
                    <div className="g-split">
                      <TextInput placeholder={bi("breakfast")} value={s.food?.times?.breakfast} onChange={(v) => patchTimes({ breakfast: v })} aria-label={bi("breakfast")} />
                      <TextInput placeholder={bi("lunch")} value={s.food?.times?.lunch} onChange={(v) => patchTimes({ lunch: v })} aria-label={bi("lunch")} />
                    </div>
                    <div className="g-split">
                      <TextInput placeholder={bi("afternoonSnacks")} value={s.food?.times?.afternoonSnacks} onChange={(v) => patchTimes({ afternoonSnacks: v })} aria-label={bi("afternoonSnacks")} />
                      <TextInput placeholder={bi("dinner")} value={s.food?.times?.dinner} onChange={(v) => patchTimes({ dinner: v })} aria-label={bi("dinner")} />
                    </div>
                  </div>
                </Field>
                <Field label={bi("q11")} optional className="g-field--q">
                  <div className="g-split">
                    <TextInput placeholder="No. 1" value={tiffins.find((tt) => tt.no === "1")?.time} onChange={(v) => setTiffin("1", v)} aria-label="Tiffin No. 1" />
                    <TextInput placeholder="No. 2" value={tiffins.find((tt) => tt.no === "2")?.time} onChange={(v) => setTiffin("2", v)} aria-label="Tiffin No. 2" />
                  </div>
                </Field>
                <Field label={bi("remarksIfAny")} htmlFor="f-food-remarks" optional>
                  <TextArea id="f-food-remarks" value={s.food?.remarks} onChange={(v) => patchFood({ remarks: v })} rows={2} />
                </Field>

                <div className="g-split">
                  <Field label={bi("q12height")} htmlFor="f-height">
                    <TextInput id="f-height" value={s.height} onChange={(v) => patchStudent({ height: v })} placeholder="cm" />
                  </Field>
                  <Field label={bi("q12weight")} htmlFor="f-weight">
                    <TextInput id="f-weight" value={s.weight} onChange={(v) => patchStudent({ weight: v })} placeholder="kg" />
                  </Field>
                </div>
                <Field label={bi("q13")} htmlFor="f-sport">
                  <Select
                    id="f-sport"
                    value={s.sportPerformance}
                    onChange={(v) => patchStudent({ sportPerformance: v })}
                    options={[
                      { value: "Bad", label: bi("bad") },
                      { value: "Very bad", label: bi("veryBad") },
                      { value: "Good", label: bi("good") },
                      { value: "Very good", label: bi("veryGood") },
                      { value: "Excellent", label: bi("excellent") },
                    ]}
                  />
                </Field>
                <Field label={bi("q14")} htmlFor="f-hobby">
                  <TextInput id="f-hobby" value={s.hobby} onChange={(v) => patchStudent({ hobby: v })} />
                </Field>
                <Field label={bi("hobbyRemarks")} htmlFor="f-hobby-remarks" optional>
                  <TextArea id="f-hobby-remarks" value={s.hobbyRemarks} onChange={(v) => patchStudent({ hobbyRemarks: v })} rows={2} />
                </Field>
                <Field label={bi("q15")} htmlFor="f-karate-remarks">
                  <TextArea id="f-karate-remarks" value={s.karateLearningRemarks} onChange={(v) => patchStudent({ karateLearningRemarks: v })} rows={4} />
                </Field>
              </FormSection>

              {/* ===== FOR THE TEACHER ===== */}
              <FormSection readOnly={readOnly} missing={missingBySection.get("teacher")} id="teacher" title={bi("teacherSectionTitle")} instruction={bi("yesNoInstruction")}>
                <YesNoCard>
                  <YesNoItem question={bi("t1")} value={t.punctual} onChange={(v) => patchTeacher({ punctual: v })} yesLabel={yes} noLabel={no} />
                  <YesNoItem question={bi("t2")} value={t.attentionToEachStudent} onChange={(v) => patchTeacher({ attentionToEachStudent: v })} yesLabel={yes} noLabel={no} />
                  <YesNoItem question={bi("t3")} value={t.hardWorking} onChange={(v) => patchTeacher({ hardWorking: v })} yesLabel={yes} noLabel={no} />
                </YesNoCard>
                <Field label={bi("t4")} hint="Select all that apply" className="g-field--q">
                  <Checklist label={bi("t4")} value={t.goodTrainingAreas} onChange={(v) => patchTeacher({ goodTrainingAreas: v })} options={TRAINING_AREAS} />
                </Field>
                <YesNoCard>
                  <YesNoItem question={bi("t5")} value={t.honest} onChange={(v) => patchTeacher({ honest: v })} yesLabel={yes} noLabel={no} />
                </YesNoCard>
                <Field label={bi("t6")} htmlFor="f-teacher-remarks">
                  <TextArea id="f-teacher-remarks" value={t.remarks} onChange={(v) => patchTeacher({ remarks: v })} rows={4} />
                </Field>
              </FormSection>

              {/* ===== ABOUT TRAINING ===== */}
              <FormSection readOnly={readOnly} missing={missingBySection.get("training")} id="training" title={bi("trainingSectionTitle")} instruction={bi("yesNoInstruction")}>
                <Field label={bi("tr1")} hint="Select all that apply" className="g-field--q">
                  <Checklist label={bi("tr1")} value={tr.trainingNeeded} onChange={(v) => patchTraining({ trainingNeeded: v })} options={TRAINING_NEEDED} />
                </Field>

                <YesNoCard>
                  <YesNoItem
                    question={bi("tr2i")}
                    value={tr.studiedSportKarateBefore?.answer}
                    onChange={(v) => patchTrainingNested("studiedSportKarateBefore", { answer: v })}
                    yesLabel={yes}
                    noLabel={no}
                  >
                    {tr.studiedSportKarateBefore?.answer ? (
                      <>
                        <TextInput placeholder={bi("styleName")} aria-label={bi("styleName")} value={tr.studiedSportKarateBefore?.styleName} onChange={(v) => patchTrainingNested("studiedSportKarateBefore", { styleName: v })} />
                        <TextInput placeholder={bi("coachName")} aria-label={bi("coachName")} value={tr.studiedSportKarateBefore?.coachName} onChange={(v) => patchTrainingNested("studiedSportKarateBefore", { coachName: v })} />
                        <TextInput placeholder={bi("yearsLearnt")} aria-label={bi("yearsLearnt")} value={tr.studiedSportKarateBefore?.yearsLearnt} onChange={(v) => patchTrainingNested("studiedSportKarateBefore", { yearsLearnt: v })} />
                      </>
                    ) : null}
                  </YesNoItem>
                  <YesNoItem question={bi("tr2ii")} value={tr.newInTraditionalFullContact} onChange={(v) => patchTraining({ newInTraditionalFullContact: v })} yesLabel={yes} noLabel={no} />
                  <YesNoItem
                    question={bi("tr2iii")}
                    value={tr.otherMartialArts?.answer}
                    onChange={(v) => patchTrainingNested("otherMartialArts", { answer: v })}
                    yesLabel={yes}
                    noLabel={no}
                  >
                    {tr.otherMartialArts?.answer ? (
                      <>
                        <TextInput placeholder={bi("styleName")} aria-label={bi("styleName")} value={tr.otherMartialArts?.styleName} onChange={(v) => patchTrainingNested("otherMartialArts", { styleName: v })} />
                        <TextInput placeholder={bi("coachName")} aria-label={bi("coachName")} value={tr.otherMartialArts?.coachName} onChange={(v) => patchTrainingNested("otherMartialArts", { coachName: v })} />
                        <TextInput placeholder={bi("yearsLearnt")} aria-label={bi("yearsLearnt")} value={tr.otherMartialArts?.yearsLearnt} onChange={(v) => patchTrainingNested("otherMartialArts", { yearsLearnt: v })} />
                      </>
                    ) : null}
                  </YesNoItem>
                  <YesNoItem
                    question={bi("tr3")}
                    value={tr.preferScientificEffectiveLesson}
                    onChange={(v) => patchTraining({ preferScientificEffectiveLesson: v })}
                    yesLabel={yes}
                    noLabel={no}
                  >
                    {tr.preferScientificEffectiveLesson === false ? (
                      <Field label={bi("suggestIfNo")} htmlFor="f-tr3">
                        <TextArea id="f-tr3" value={tr.preferScientificSuggestion} onChange={(v) => patchTraining({ preferScientificSuggestion: v })} rows={2} />
                      </Field>
                    ) : null}
                  </YesNoItem>
                  <YesNoItem question={bi("tr4")} value={tr.preferOnlyFitness} onChange={(v) => patchTraining({ preferOnlyFitness: v })} yesLabel={yes} noLabel={no}>
                    {tr.preferOnlyFitness === true ? (
                      <Field label={bi("suggestIfYes")} htmlFor="f-tr4">
                        <TextArea id="f-tr4" value={tr.preferOnlyFitnessSuggestion} onChange={(v) => patchTraining({ preferOnlyFitnessSuggestion: v })} rows={2} />
                      </Field>
                    ) : null}
                  </YesNoItem>
                  <YesNoItem question={bi("tr5")} value={tr.onlyNeedBeltCertificate} onChange={(v) => patchTraining({ onlyNeedBeltCertificate: v })} yesLabel={yes} noLabel={no}>
                    {tr.onlyNeedBeltCertificate === false ? (
                      <Field label={bi("suggestIfNo")} htmlFor="f-tr5">
                        <TextArea id="f-tr5" value={tr.onlyNeedBeltCertificateSuggestion} onChange={(v) => patchTraining({ onlyNeedBeltCertificateSuggestion: v })} rows={2} />
                      </Field>
                    ) : null}
                  </YesNoItem>
                </YesNoCard>

                <Field label={bi("tr6")} htmlFor="f-tr6">
                  <TextArea id="f-tr6" value={tr.remarksAndSuggestion} onChange={(v) => patchTraining({ remarksAndSuggestion: v })} rows={3} />
                </Field>
              </FormSection>

              {/* ===== SIGNATURE ===== */}
              <FormSection readOnly={readOnly} missing={missingBySection.get("signature")} id="signature" title={bi("guardianSignature")}>
                <Field label={bi("filledByName")} htmlFor="f-filled-by" hint="This name is printed on the form as the guardian's signature">
                  <TextInput id="f-filled-by" value={data.filledByName} onChange={(v) => setData((d) => ({ ...d, filledByName: v }))} placeholder="e.g. Guardian's full name" />
                </Field>
              </FormSection>

              {!readOnly && (
                <div className="g-action-bar">
                  {!isEditing && (
                    <button type="button" className="g-btn g-btn--secondary" disabled={busy} onClick={saveDraft}>
                      {saving ? "Saving..." : bi("saveDraft")}
                    </button>
                  )}
                  <button type="button" className="g-btn g-btn--primary" disabled={busy} onClick={handleSubmit}>
                    {isEditing ? (submitting ? "Saving..." : "Save Changes") : submitting ? "Submitting..." : bi("submitForm")}
                  </button>
                </div>
              )}
            </fieldset>
          </ReadOnlyProvider>
        </div>
      </div>

      <Sheet
        open={draftSavedModalOpen}
        onClose={() => setDraftSavedModalOpen(false)}
        title="Draft Saved"
        width={460}
        closable={false}
        footer={
          <button type="button" className="g-btn g-btn--primary g-btn--block" onClick={() => setDraftSavedModalOpen(false)}>
            Yes, I Understand
          </button>
        }
      >
        <p className="g-muted">
          Your information has been saved, but it has <strong style={{ color: "var(--ink)" }}>not been submitted</strong> yet — your instructor can&apos;t
          see it until you submit. Please make sure every question is filled in, then click <strong style={{ color: "var(--ink)" }}>{bi("submitForm")}</strong>.
        </p>
      </Sheet>
    </Page>
  );
}
