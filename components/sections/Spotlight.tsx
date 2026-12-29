import type { SpotlightSection } from "@/lib/types";
import { Reveal, Section, SectionHeader } from "@/components/sections/parts";
import { SpotlightClient } from "@/components/sections/SpotlightClient";

/** Beyond the Deal (TTR-3846): "In the Spotlight", filter tabs and one card per appearance. */
export function Spotlight({ s }: { s: SpotlightSection }) {
  return (
    <Section tone="sand">
      <div className="container-box">
        <Reveal>
          <SectionHeader heading={s.heading} text={s.text} />
        </Reveal>
        <SpotlightClient items={s.items} />
      </div>
    </Section>
  );
}
