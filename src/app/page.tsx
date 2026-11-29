import { Navbar } from "@/components/layout/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { StatsSection } from "@/components/landing/StatsSection";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { VerificationWorkflow } from "@/components/landing/VerificationWorkflow";
import { TrustNetworkPreview } from "@/components/landing/TrustNetworkPreview";
import { CompensationSection } from "@/components/landing/CompensationSection";
import { FraudReportingSection } from "@/components/landing/FraudReportingSection";
import { SecuritySection } from "@/components/landing/SecuritySection";
import { CTASection } from "@/components/landing/CTASection";
import { Footer } from "@/components/landing/Footer";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#080D18] text-[#EAF0F8]">
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <HeroSection />
        <StatsSection />
        <HowItWorks />
        <VerificationWorkflow />
        <TrustNetworkPreview />
        <CompensationSection />
        <FraudReportingSection />
        <SecuritySection />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}
