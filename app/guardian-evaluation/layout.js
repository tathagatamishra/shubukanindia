import { Figtree } from "next/font/google";
import "@/components/GuardianEvaluation/gef-ui.css";
import { GuardianAuthProvider } from "@/components/GuardianEvaluation/Context/GuardianAuthContext";
import { FormFontSizeProvider } from "@/components/GuardianEvaluation/Context/FormFontSizeContext";
import { LanguageProvider } from "@/components/GuardianEvaluation/UI/LanguageSwitcher";
import GefRoot from "@/components/GuardianEvaluation/UI/GefRoot";

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-figtree",
  display: "swap",
});

export const metadata = {
  title: "Guardian Evaluation Form",
  description: "Shubukan India Guardian Evaluation Form portal",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function GuardianEvaluationLayout({ children }) {
  return (
    <GuardianAuthProvider>
      <FormFontSizeProvider>
        {/* Rendered anywhere in the tree, Next.js hoists this into <head> and starts
            fetching it immediately, so the loader's image is already cached/in-flight
            by the time any loading state (route-level or client-triggered) mounts it. */}
        <link rel="preload" as="image" href="/images/loader-elephant.png" fetchPriority="high" />
        <GefRoot className={figtree.variable}>
          {/* Inside GefRoot so the Language sheet gets the app's colours and font. */}
          <LanguageProvider>{children}</LanguageProvider>
        </GefRoot>
      </FormFontSizeProvider>
    </GuardianAuthProvider>
  );
}
