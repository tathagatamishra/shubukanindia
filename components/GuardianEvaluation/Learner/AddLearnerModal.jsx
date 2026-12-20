"use client";
import React, { useEffect, useState } from "react";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { useGuardianAuth } from "../Context/GuardianAuthContext";
import Sheet from "../UI/Sheet";
import { Field, TextInput } from "../UI/FormFields";
import { initials } from "../UI/GefNav";

const sameCard = (a, b) => a && b && a.dojoId === b.dojoId && a.instructorCode === b.instructorCode;

// Add or edit a learner: the child's name, then one dojo & instructor from a
// compact list with small photos.
export default function AddLearnerModal({ open, onClose, onCreated, learner }) {
  const { authHeader } = useGuardianAuth();
  const { addToast } = useToast();
  const isEdit = !!learner;
  const [cards, setCards] = useState([]);
  const [loadingCards, setLoadingCards] = useState(true);
  const [selected, setSelected] = useState(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(learner?.name || "");
    setLoadingCards(true);
    shubukan_api
      .get("/guardian/dojo-instructor-directory", { headers: authHeader })
      .then((res) => {
        const list = (res.data.data || []).filter((c) => c.instructorCode);
        setCards(list);
        if (learner) {
          const match = list.find((c) => c.dojoId === learner.dojoId && c.instructorName === learner.instructorName);
          setSelected(
            match || {
              dojoId: learner.dojoId,
              dojoName: learner.dojoName,
              instructorName: learner.instructorName,
              instructorCode: learner.instructorCode,
            },
          );
        } else {
          setSelected(null);
        }
      })
      .catch(() => addToast("Could not load dojo list", "error"))
      .finally(() => setLoadingCards(false));
  }, [open, learner]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return addToast("Please enter the learner's name", "warning");
    if (!selected) return addToast("Please select a dojo and instructor", "warning");

    setSaving(true);
    try {
      const payload = {
        name,
        dojoId: selected.dojoId,
        dojoName: selected.dojoName,
        instructorName: selected.instructorName,
        instructorCode: selected.instructorCode,
      };
      const res = isEdit
        ? await shubukan_api.put(`/guardian/learner/${learner._id}`, payload, { headers: authHeader })
        : await shubukan_api.post("/guardian/learner", payload, { headers: authHeader });
      addToast(isEdit ? "Learner updated" : "Learner added", "success");
      onCreated?.(res.data.data);
      setName("");
      setSelected(null);
      onClose();
    } catch (err) {
      addToast(err.response?.data?.message || `Could not ${isEdit ? "update" : "add"} learner`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={isEdit ? "Edit learner" : "Add a learner"} width={560}>
      <form onSubmit={handleSubmit} className="g-stack" style={{ "--gap": "16px" }}>
        <Field label="Child's name" htmlFor="learner-name">
          <TextInput id="learner-name" value={name} onChange={setName} placeholder="Full name" autoComplete="off" required />
        </Field>

        <div className="g-stack" style={{ "--gap": "8px" }}>
          <span className="g-label" id="dojo-label">
            Dojo &amp; instructor
          </span>
          {loadingCards ? (
            <div className="g-skeleton" style={{ height: 200 }} />
          ) : cards.length === 0 ? (
            <p className="g-empty">No dojos found.</p>
          ) : (
            <div className="g-pick-list" role="radiogroup" aria-labelledby="dojo-label">
              {cards.map((c) => {
                const on = sameCard(selected, c);
                return (
                  <button
                    key={`${c.dojoId}-${c.instructorCode}`}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`g-pick ${on ? "is-on" : ""}`}
                    onClick={() => setSelected(c)}
                  >
                    {c.profileImage ? (
                      <img className="g-avatar" src={c.profileImage} alt="" loading="lazy" width={44} height={44} />
                    ) : (
                      <span className="g-avatar" aria-hidden="true">
                        {initials(c.instructorName)}
                      </span>
                    )}
                    <span className="g-grow">
                      <span className="g-bold" style={{ display: "block" }}>
                        {c.instructorName}
                      </span>
                      <span className="g-small g-muted" style={{ display: "block" }}>
                        {c.dojoName}
                      </span>
                    </span>
                    <span className="g-radio" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button type="submit" className="g-btn g-btn--primary g-btn--block" disabled={saving}>
          {isEdit ? (saving ? "Saving..." : "Save changes") : saving ? "Adding..." : "Add learner"}
        </button>
      </form>
    </Sheet>
  );
}
