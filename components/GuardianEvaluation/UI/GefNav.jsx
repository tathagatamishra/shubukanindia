"use client";
import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FiChevronLeft, FiChevronDown, FiHome, FiFileText, FiUser } from "react-icons/fi";
import { useGuardianAuth } from "../Context/GuardianAuthContext";
import TranslateButton from "./LanguageSwitcher";
import TextSizeButton from "./TextSize";

const HOME = "/guardian-evaluation";
export const GUARDIAN_TABS = [
  { href: HOME, label: "Home", icon: FiHome },
  { href: `${HOME}/submissions`, label: "Submissions", icon: FiFileText },
  { href: `${HOME}/account`, label: "Account", icon: FiUser },
];

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

function activeTab(pathname) {
  if (pathname.startsWith(`${HOME}/submissions`)) return 1;
  if (pathname.startsWith(`${HOME}/account`)) return 2;
  if (pathname === HOME || pathname.startsWith(`${HOME}/form`)) return 0;
  return -1;
}

// Phone: a 56 px app bar (back button or logo, page title, header tools).
// Desktop: a 72 px top bar (logo and brand, tabs, tools, account).
export function AppBar({
  title,
  back = false,
  backHref = HOME,
  area = "guardian",
  tabs = false,
  textSize = false,
  right = null,
  desktopRight = null,
  tabList = null,
}) {
  const router = useRouter();
  const pathname = usePathname() || "";
  const { guardian } = useGuardianAuth();
  const isGuardianArea = area === "guardian";
  const brand = area === "admin" ? "Admin" : area === "staff" ? "Staff" : area === "instructor" ? "Instructor" : "Guardian Evaluation";
  const active = activeTab(pathname);
  const brandHref = area === "admin" ? `${HOME}/admin` : area === "instructor" ? `${HOME}/instructor` : HOME;

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push(backHref);
  };

  return (
    <header className={`g-bar ${back ? "g-bar--back" : ""}`}>
      {back ? (
        <button type="button" className="g-icon-btn g-bar__back" onClick={goBack} aria-label="Back">
          <FiChevronLeft size={24} />
        </button>
      ) : null}
      <Link href={brandHref} className="g-bar__brand" aria-label={`${brand} home`}>
        <img className="g-bar__logo" src="/assets/indiashubukan.png" alt="" width={40} height={40} />
        <span className="g-bar__brand-text">
          <span className="g-bar__title">{brand}</span>
          <span className="g-bar__sub">Shubukan India</span>
        </span>
      </Link>
      <span className="g-bar__title g-bar__phone-title">{title || brand}</span>

      {tabs ? (
        <nav className="g-bar__tabs" aria-label="Main">
          {GUARDIAN_TABS.slice(0, 2).map((t, i) => (
            <Link key={t.href} href={t.href} className={`g-tab ${active === i ? "is-active" : ""}`} aria-current={active === i ? "page" : undefined}>
              <t.icon size={18} aria-hidden="true" />
              {t.label}
            </Link>
          ))}
        </nav>
      ) : null}
      {tabList ? (
        <nav className="g-bar__tabs" aria-label="Main">
          {tabList.map((t) => (
            <button key={t.key} type="button" className={`g-tab ${t.active ? "is-active" : ""}`} aria-current={t.active ? "page" : undefined} onClick={t.onSelect}>
              {t.icon ? <t.icon size={18} aria-hidden="true" /> : null}
              {t.label}
            </button>
          ))}
        </nav>
      ) : null}

      <div className="g-bar__tools">
        {textSize ? <TextSizeButton /> : null}
        {isGuardianArea ? <TranslateButton /> : null}
        {right}
        {desktopRight}
        {tabs && guardian ? (
          <Link href={`${HOME}/account`} className={`g-account-pill g-bar__account ${active === 2 ? "is-active" : ""}`}>
            <span className="g-avatar g-avatar--sm" aria-hidden="true">
              {initials(guardian.name)}
            </span>
            Account
            <FiChevronDown size={16} color="var(--muted)" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </header>
  );
}

// Phones only: Home, Submissions and Account, each icon on the same line as its label.
export function BottomNav() {
  const pathname = usePathname() || "";
  const active = activeTab(pathname);
  return (
    <nav className="g-bottom-nav" aria-label="Main">
      {GUARDIAN_TABS.map((t, i) => (
        <Link key={t.href} href={t.href} className={`g-bottom-nav__item ${active === i ? "is-active" : ""}`} aria-current={active === i ? "page" : undefined}>
          <span className="g-bottom-nav__pill">
            <t.icon size={18} aria-hidden="true" />
            {t.label}
          </span>
        </Link>
      ))}
    </nav>
  );
}

// A whole screen: header, page body (content column) and, for signed-in
// guardian pages, the phone bottom nav.
export function Page({ bar = {}, tabs = false, width, top, wide = false, children, className = "" }) {
  return (
    <div className={`g-page ${tabs ? "g-app--tabs" : ""} ${className}`}>
      <AppBar {...bar} tabs={tabs || bar.tabs} />
      <main className="g-main" style={top ? { "--top": `${top}px` } : undefined}>
        <div className={`g-content ${wide ? "g-content--wide" : ""}`} style={width ? { "--content-w": `${width}px` } : undefined}>
          {children}
        </div>
      </main>
      {tabs ? <BottomNav /> : null}
    </div>
  );
}

export { initials };
export default AppBar;
