import AuthGate from "@/components/GuardianEvaluation/AuthGate";
import Account from "@/components/GuardianEvaluation/Account";

export const metadata = { title: "Account" };

export default function Page() {
  return (
    <AuthGate>
      <Account />
    </AuthGate>
  );
}
