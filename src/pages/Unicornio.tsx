import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Helmet } from "react-helmet-async";
import { UnicornHero } from "@/components/unicorn/UnicornHero";
import { UnicornProblem } from "@/components/unicorn/UnicornProblem";
import { UnicornSolution } from "@/components/unicorn/UnicornSolution";
import { UnicornLifecycle } from "@/components/unicorn/UnicornLifecycle";
import { UnicornAgency } from "@/components/unicorn/UnicornAgency";
import { UnicornCommerce } from "@/components/unicorn/UnicornCommerce";
import { UnicornControl } from "@/components/unicorn/UnicornControl";
import { UnicornMarket } from "@/components/unicorn/UnicornMarket";
import { UnicornTiming } from "@/components/unicorn/UnicornTiming";
import { UnicornRevenue } from "@/components/unicorn/UnicornRevenue";
import { UnicornVision } from "@/components/unicorn/UnicornVision";
import { UnicornFooter } from "@/components/unicorn/UnicornFooter";

export default function Unicornio() {
  return (
    <DashboardLayout>
      <Helmet>
        <title>Unicórnio — Influencer OS</title>
        <meta name="description" content="A primeira infraestrutura de vida digital para influenciadores virtuais." />
      </Helmet>

      <div className="max-w-5xl mx-auto space-y-24 pb-20">
        <UnicornHero />
        <UnicornProblem />
        <UnicornSolution />
        <UnicornLifecycle />
        <UnicornAgency />
        <UnicornCommerce />
        <UnicornControl />
        <UnicornMarket />
        <UnicornRevenue />
        <UnicornTiming />
        <UnicornVision />
        <UnicornFooter />
      </div>
    </DashboardLayout>
  );
}
