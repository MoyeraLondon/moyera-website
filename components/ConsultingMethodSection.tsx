import { ActionLink, SectionLabel } from "./Primitives";
import { MethodInteractive } from "./MethodInteractive";

type ConsultingMethodSectionProps = {
  steps: Parameters<typeof MethodInteractive>[0]["steps"];
};

export function ConsultingMethodSection({ steps }: ConsultingMethodSectionProps) {
  return (
    <section className="section method-preview" id="method">
      <div className="wrap">
        <SectionLabel index="04">The MOYERA Method</SectionLabel>
        <div className="section-heading">
          <h2>
            How we{" "}
            <em>work.</em>
          </h2>
          <div>
            <p>
              A consistent, proportionate approach for every engagement, from
              a two-day workshop to a six-month programme.
            </p>
            <ActionLink href="/about">See our approach</ActionLink>
          </div>
        </div>
        <MethodInteractive light steps={steps} />
      </div>
    </section>
  );
}
