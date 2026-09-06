import Image from "next/image";
import { Suspense } from "react";
import { EvidenceInspector, EvidenceLink } from "@/components/operator/evidence-inspector";
import { PageHeader, ReviewDiff } from "@/components/operator/primitives";
import { BusinessProfile, ProfileRow } from "@/components/operator/business-profile";
import { demoEvidence, demoOverview } from "@/lib/operator/demo-fixtures";
export default function DemoBriefPage() {
  const model = demoOverview();
  return (
    <>
      <PageHeader
        title="Business brief"
        description="Your offer, its sources, and the details still worth checking."
      />
      <Suspense>
        <EvidenceInspector evidence={demoEvidence}>
          <BusinessProfile active="business">
            <ProfileRow title="The business" description="The current confirmed profile.">
              <p>{model.brief}</p>
              <div className="op-profile-facts">
                <span>
                  <strong>{model.facts}</strong> confirmed facts
                </span>
                <span>
                  <strong>{model.assumptions}</strong> assumptions
                </span>
                <span>
                  <strong>{model.unknowns}</strong> unknowns
                </span>
              </div>
            </ProfileRow>
            <ProfileRow title="Current offer" description="What is included in one kit.">
              <div className="op-offer">
                <Image
                  src="/fieldwork/desk-kit.svg"
                  alt="Illustrated Fieldwork desk kit: mat, planning pad and cable organiser"
                  width={240}
                  height={134}
                  unoptimized
                  className="op-offer-art"
                />
                <strong>
                  €80<span> / desk kit</span>
                </strong>
                <p>Desk mat, reusable planning pad and cable organiser. VAT included.</p>
                <EvidenceLink id="pricing-current">Inspect confirmed source</EvidenceLink>
              </div>
            </ProfileRow>
            <ProfileRow
              title="Price conflict"
              description="Review both sources before changing any customer-facing price."
            >
              <ReviewDiff
                beforeLabel="Older website · 20 Aug 2026"
                afterLabel="Confirmed offer · 31 Aug 2026"
                before={
                  <>
                    <h3>€72 per kit</h3>
                    <EvidenceLink id="pricing-website">Inspect website source</EvidenceLink>
                  </>
                }
                after={
                  <>
                    <h3>€80 per kit</h3>
                    <EvidenceLink id="pricing-current">Inspect confirmed source</EvidenceLink>
                  </>
                }
              />
              <p className="op-meta">
                Reviewing this example does not publish a price or change the confirmed offer.
              </p>
            </ProfileRow>
            <ProfileRow
              title="Business evidence"
              description="Original records stay available for every decision."
            >
              <ul className="op-source-list">
                {demoEvidence
                  .filter((item) => item.kind !== "Measurement")
                  .map((item) => (
                    <li key={item.id}>
                      <div>
                        <h3>{item.title}</h3>
                        <p>
                          {item.kind} · {item.source}
                        </p>
                      </div>
                      <EvidenceLink id={item.id}>Inspect</EvidenceLink>
                    </li>
                  ))}
              </ul>
            </ProfileRow>
          </BusinessProfile>
        </EvidenceInspector>
      </Suspense>
    </>
  );
}
