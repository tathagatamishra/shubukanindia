"use client";
import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiChevronRight, FiExternalLink, FiGlobe, FiHelpCircle, FiLogOut, FiType } from "react-icons/fi";
import { useGuardianAuth } from "./Context/GuardianAuthContext";
import { Page, initials } from "./UI/GefNav";
import { useLanguage } from "./UI/LanguageSwitcher";
import { TextSizeSlider } from "./UI/TextSize";

// Everything that used to sit on every page lives here once: language,
// text size, site links and Log out.
export default function Account() {
  const router = useRouter();
  const { guardian, logout } = useGuardianAuth();
  const language = useLanguage();

  const handleLogout = () => {
    logout();
    router.push("/guardian-evaluation");
  };

  return (
    <Page tabs bar={{ title: "Account" }} width={560}>
      <div className="g-profile">
        <span className="g-avatar" aria-hidden="true">
          {initials(guardian?.name)}
        </span>
        <div className="g-grow">
          <h1 className="g-h2">{guardian?.name}</h1>
          <p className="g-small g-muted">{guardian?.email || "Guardian account"}</p>
        </div>
      </div>

      <section className="g-card g-settings" aria-label="Settings">
        <button type="button" className="g-setting" onClick={language?.openSheet}>
          <FiGlobe size={20} aria-hidden="true" />
          <span className="g-grow">Language</span>
          <span className="g-setting__value notranslate">{language?.current.name}</span>
          <FiChevronRight size={18} color="var(--muted)" aria-hidden="true" />
        </button>
        <div className="g-setting g-setting--block">
          <span className="g-row">
            <FiType size={20} aria-hidden="true" />
            <span className="g-grow">Text size</span>
          </span>
          <TextSizeSlider showLabel={false} />
        </div>
      </section>

      <section className="g-card g-settings" aria-label="More">
        <Link href="/help-and-faqs" className="g-setting">
          <FiHelpCircle size={20} aria-hidden="true" />
          <span className="g-grow">Help &amp; FAQ</span>
          <FiChevronRight size={18} color="var(--muted)" aria-hidden="true" />
        </Link>
        <Link href="/" className="g-setting">
          <FiExternalLink size={20} aria-hidden="true" />
          <span className="g-grow">Shubukan India website</span>
          <FiExternalLink size={18} color="var(--muted)" aria-hidden="true" />
        </Link>
      </section>

      <button type="button" className="g-btn g-btn--danger g-btn--block" onClick={handleLogout}>
        <FiLogOut size={18} aria-hidden="true" />
        Log out
      </button>
    </Page>
  );
}
