export type ContactFaqItem = Readonly<{
  question: string;
  answer: string;
}>;

export const CONTACT_FAQ_ITEMS: readonly ContactFaqItem[] = [
  {
    question: "What does a digital transformation and implementation consultancy do?",
    answer:
      "We help organisations work out where digital can improve how they operate, plan the change, and deliver it. At MOYERA London that covers digital strategy, process redesign, project delivery and helping your people adopt new ways of working.",
  },
  {
    question: "How can AI consulting help my organisation?",
    answer:
      "We help you decide where artificial intelligence adds value, which AI tools are safe to use, and what rules and controls you need. The result is a practical AI strategy your team can follow.",
  },
  {
    question: "What is AI governance, and do we need it?",
    answer:
      "AI governance is the set of roles, policies and controls that decide how AI is chosen, approved and used in your organisation. If your staff already use AI tools, you need it, so that data, quality and risk are managed.",
  },
  {
    question: "Do you offer AI training for teams and leaders?",
    answer:
      "Yes. Our AI Foundation course is available now, with Intermediate and Advanced levels coming soon. We also run AI for business and leadership. Sessions are practical and tailored to your organisation.",
  },
  {
    question: "What other training courses do you offer?",
    answer:
      "Digital transformation, digital leadership, project and product management, Agile and human-centred design. Our flagship programme, Digital Project, Product & AI Leadership, brings these together.",
  },
  {
    question: "Is your training delivered online or in person?",
    answer:
      "Both. We deliver on-site, remotely or as a mix, in English, with translation support available.",
  },
  {
    question: "What happens in a free discovery session?",
    answer:
      "It's a 30-minute conversation. You tell us about your challenge, we ask a few questions, and we tell you honestly whether we can help and where we'd start. There's no obligation.",
  },
  {
    question: "Are you independent of software vendors?",
    answer:
      "Yes. We don't resell software, so our recommendations on AI tools and platforms are based only on what fits your organisation and your budget.",
  },
] as const;
