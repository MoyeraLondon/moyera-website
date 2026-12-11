import type { Service } from "./content";

export interface ServiceScopeItem {
  readonly title: string;
  readonly paragraph: string;
  readonly comingSoon?: boolean;
  readonly link?: {
    readonly href: string;
    readonly label: string;
    readonly suffix?: string;
  };
}

// Detail-page copy is separate from the offerings used by Services cards.
export const SERVICE_SCOPE_ITEMS: Readonly<
  Record<string, readonly ServiceScopeItem[]>
> = {
  "digital-transformation": [
    {
      title: "Digital transformation strategy",
      paragraph:
        "A clear plan for where digital can improve your organisation, what to do first, and how you will measure progress.",
    },
    {
      title: "Digital maturity and readiness assessments",
      paragraph:
        "A structured review of your people, processes, data and technology, showing where you stand today and what is holding you back.",
    },
    {
      title: "Business process improvement and redesign",
      paragraph:
        "We map how work gets done now, remove the steps that waste time, and redesign processes before any technology is added.",
    },
    {
      title: "Transformation roadmaps",
      paragraph:
        "A phased plan with priorities, owners, costs and milestones, so everyone knows what happens when.",
    },
    {
      title: "Project and programme management",
      paragraph:
        "Hands-on leadership of your projects, keeping scope, budget, risks and suppliers under control from start to finish.",
    },
    {
      title: "Product management advisory",
      paragraph:
        "Guidance on defining digital products and services around real user needs, with clear priorities your team can deliver.",
    },
    {
      title: "Digital implementation leadership",
      paragraph:
        "An experienced lead on your side during delivery, coordinating your team and your technology suppliers and keeping decisions moving.",
    },
    {
      title: "Stakeholder engagement and organisational change",
      paragraph:
        "We involve the people affected early, communicate clearly, and prepare teams so new ways of working are adopted.",
    },
    {
      title: "Technology adoption and benefits realisation",
      paragraph:
        "We track whether new systems are being used, and whether they deliver the time, cost or service improvements you expected.",
    },
  ],
  "ai-strategy-governance": [
    {
      title: "AI readiness and maturity assessments",
      paragraph:
        "A review of your data, skills, technology and governance that shows how ready you are for AI and what to put in place first.",
    },
    {
      title: "AI strategy and implementation roadmaps",
      paragraph:
        "A practical plan for where AI will add value in your organisation, in what order, and with what investment.",
    },
    {
      title: "AI governance frameworks",
      paragraph:
        "Clear roles, decision rights and controls for how AI is chosen, approved, used and monitored.",
    },
    {
      title: "Responsible AI policies",
      paragraph:
        "Plain-language rules for staff on which AI tools are allowed, what data can be used, and where human review is required.",
    },
    {
      title: "AI use-case identification and prioritisation",
      paragraph:
        "We work with your teams to find AI opportunities and rank them by value, risk and feasibility.",
    },
    {
      title: "AI risk assessment and advisory",
      paragraph:
        "We identify the risks of a planned use of AI, such as data protection, bias, accuracy and security, and recommend proportionate controls.",
    },
    {
      title: "Workforce AI enablement",
      paragraph:
        "Practical support that helps staff use approved AI tools confidently and safely in their daily work.",
    },
    {
      title: "AI adoption and change management",
      paragraph:
        "We plan the rollout, prepare teams and track usage, so AI tools become part of how work is done.",
    },
    {
      title: "AI literacy and leadership workshops",
      paragraph:
        "Short sessions that give leaders and teams a shared understanding of what AI can and cannot do.",
    },
  ],
  "training-development": [
    {
      title: "Digital transformation and digital leadership",
      paragraph:
        "How to lead digital change: setting direction, choosing priorities and bringing people with you.",
    },
    {
      title: "AI Foundation",
      paragraph:
        "Three levels of AI training, from core concepts and safe everyday use to applying AI in complex work.",
    },
    {
      title: "AI Intermediate",
      paragraph: "In development. Get in touch to hear when it launches.",
      comingSoon: true,
    },
    {
      title: "AI Advanced",
      paragraph: "In development. Get in touch to hear when it launches.",
      comingSoon: true,
    },
    {
      title: "AI for business and leadership",
      paragraph:
        "What leaders need to know to make sound decisions on AI investment, risk and governance.",
    },
    {
      title: "Digital Project, Product & AI Leadership (flagship)",
      paragraph:
        "Our 10-module programme in project and product management, Agile, human-centred design and applied AI, delivered over 7–14 days.",
      link: {
        href: "/what-we-do#digital-project-product-ai-leadership",
        label: "View the programme",
      },
    },
    {
      title: "Project & Product Management",
      paragraph:
        "How to plan, deliver and improve projects and products that meet real user needs.",
    },
    {
      title: "Agile ways of working",
      paragraph:
        "Practical Agile methods for planning, delivering and improving work in short cycles.",
    },
    {
      title: "Change management and digital adoption",
      paragraph:
        "How to prepare people for change, and make sure new tools and processes are used.",
    },
    {
      title: "Human-centred design",
      paragraph:
        "Methods for understanding users and designing services around what they need.",
    },
  ],
};

export function getServiceScopeItems(
  service: Pick<Service, "arm" | "slug">
): readonly ServiceScopeItem[] | undefined {
  if (
    service.arm !== "london" ||
    !Object.hasOwn(SERVICE_SCOPE_ITEMS, service.slug)
  ) {
    return undefined;
  }
  return SERVICE_SCOPE_ITEMS[service.slug];
}
