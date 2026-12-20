"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiClock, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import { shubukan_api } from "@/config";
import { useToast } from "@/components/UIComponent/Toast/Toast";
import { useGuardianAuth } from "./Context/GuardianAuthContext";
import { Page } from "./UI/GefNav";
import { StatusBadge } from "./UI/Basics";
import Menu from "./UI/Menu";
import ConfirmModal from "./UI/ConfirmModal";
import AddLearnerModal from "./Learner/AddLearnerModal";
import { formatWindowDate } from "./Window/windowDates";

const ACTION = { pending: "Fill form", draft: "Continue", submitted: "View" };

// Home: what to do now. Each open window is one banner with its deadline;
// each learner card has one main action per open window.
export default function Dashboard() {
  const { authHeader } = useGuardianAuth();
  const { addToast } = useToast();
  const [learners, setLearners] = useState(null);
  const [windows, setWindows] = useState(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const load = useCallback(() => {
    shubukan_api
      .get("/guardian/learner", { headers: authHeader })
      .then((res) => setLearners(res.data.data || []))
      .catch(() => {
        setLearners([]);
        addToast("Could not load learners", "error");
      });
    shubukan_api
      .get("/guardian/evaluation-window/active", { headers: authHeader })
      .then((res) => setWindows(res.data.data || []))
      .catch(() => {
        setWindows([]);
        addToast("Could not load evaluation windows", "error");
      });
  }, [authHeader]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRemove = async (id) => {
    try {
      await shubukan_api.delete(`/guardian/learner/${id}`, { headers: authHeader });
      addToast("Learner removed", "success");
      load();
    } catch (err) {
      addToast(err.response?.data?.message || "Could not remove learner", "error");
    } finally {
      setRemoving(null);
    }
  };

  // learnerId -> [{ window, status }]
  const forms = new Map();
  (windows || []).forEach(({ window, learners: ls }) =>
    ls.forEach(({ learner, status }) => {
      if (!forms.has(learner._id)) forms.set(learner._id, []);
      forms.get(learner._id).push({ window, status });
    }),
  );

  return (
    <Page tabs width={960}>
      {windows === null ? (
        <div className="g-skeleton" style={{ height: 70 }} />
      ) : windows.length ? (
        windows.map(({ window }) => (
          <div key={window._id} className="g-window-banner" role="status">
            <span className="g-window-banner__icon" aria-hidden="true">
              <FiClock size={20} />
            </span>
            <div className="g-grow">
              <p className="g-bold">{window.title} is open</p>
              <p className="g-small g-muted">Submit by {formatWindowDate(window.endDate)}</p>
            </div>
          </div>
        ))
      ) : (
        <div className="g-card g-card--flat">
          <p className="g-bold">No evaluation is open right now</p>
          <p className="g-small g-muted">When your dojo opens one, it shows here and you get an email.</p>
        </div>
      )}

      <section className="g-stack" style={{ "--gap": "12px" }} aria-labelledby="learners-title">
        <div className="g-row">
          <h2 id="learners-title" className="g-h2 g-grow">
            Your learners
          </h2>
          <button type="button" className="g-btn g-btn--ghost" style={{ height: 40 }} onClick={() => setAdding(true)}>
            <FiPlus size={18} aria-hidden="true" />
            Add
          </button>
        </div>

        {learners === null ? (
          <div className="g-skeleton" style={{ height: 180 }} />
        ) : learners.length === 0 ? (
          <div className="g-card g-card--flat g-center">
            <p className="g-muted">Add your child to fill their evaluation form.</p>
            <button type="button" className="g-btn g-btn--primary g-btn--block" onClick={() => setAdding(true)}>
              <FiPlus size={18} aria-hidden="true" />
              Add learner
            </button>
          </div>
        ) : (
          <div className="g-learners g-stack">
            {learners.map((l) => (
              <article key={l._id} className="g-card g-learner">
                <div className="g-learner__top">
                  <div className="g-grow g-stack" style={{ "--gap": "2px" }}>
                    <h3 className="g-bold">{l.name}</h3>
                    <p className="g-small g-muted">{l.dojoName}</p>
                    <p className="g-small g-muted">{l.instructorName}</p>
                  </div>
                  <Menu
                    label={`More actions for ${l.name}`}
                    items={[
                      { label: "Edit details", icon: <FiEdit2 size={18} />, onSelect: () => setEditing(l) },
                      { label: "Remove learner", icon: <FiTrash2 size={18} />, danger: true, onSelect: () => setRemoving(l) },
                    ]}
                  />
                </div>
                {(forms.get(l._id) || []).map(({ window, status }) => (
                  <div key={window._id} className="g-stack" style={{ "--gap": "14px" }}>
                    <div className="g-learner__status">
                      <StatusBadge status={status} home />
                      <span className="g-small g-muted">{window.title}</span>
                    </div>
                    <Link
                      href={`/guardian-evaluation/form/${l._id}/${window._id}`}
                      className={`g-btn g-btn--block ${status === "submitted" ? "g-btn--secondary" : "g-btn--primary"}`}
                    >
                      {ACTION[status] || "Open"}
                    </Link>
                  </div>
                ))}
              </article>
            ))}
          </div>
        )}
      </section>

      <AddLearnerModal open={adding} onClose={() => setAdding(false)} onCreated={load} />
      <AddLearnerModal open={!!editing} learner={editing} onClose={() => setEditing(null)} onCreated={load} />
      <ConfirmModal
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => handleRemove(removing._id)}
        title={`Remove ${removing?.name || "this learner"}?`}
        message="This can't be undone."
        confirmLabel="Remove"
        icon={<FiTrash2 size={18} aria-hidden="true" />}
      />
    </Page>
  );
}
