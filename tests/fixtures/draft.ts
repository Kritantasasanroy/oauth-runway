import { GUIDE_URL } from "./evidence";

export function dropboxDraft() {
  return {
    oauth: "offered",
    summary: "New apps start in development.",
    assumes: "A product whose customers connect their own Dropbox accounts.",
    gate: "limited_until_approved",
    gate_facts: ["F2"],
    admin: "never",
    admin_facts: [],
    flags: { business_verification: false, fee_or_paid_plan: false, demo_video: false, verified_domain: false },
    flag_facts: [],
    wait: { min_business_days: null, max_business_days: null, note: "Not published", facts: [] },
    milestones: [],
    before_approval: [
      { text: "Only your own account links.", facts: ["F2"] },
      { text: "Invented limit.", facts: ["F40"] },
    ],
    phases: [
      {
        phase: "submit",
        steps: [{ title: "Apply", detail: "Apply from settings.", link: null, minutes_min: 20, minutes_max: 30, facts: ["F2"] }],
      },
      {
        phase: "create",
        steps: [
          { title: "Create the app", detail: "Open the console.", link: GUIDE_URL, minutes_min: 5, minutes_max: 10, facts: ["F1"] },
          { title: "Pay a fee", detail: "Pay.", link: "https://phishing.test/pay", minutes_min: 1, minutes_max: 2, facts: [] },
          { title: "Name it", detail: "Pick a name.", link: "https://phishing.test/name", minutes_min: 1, minutes_max: 2, facts: ["F1"] },
        ],
      },
    ],
    review_needs: [],
    blockers: [{ title: "Frozen", symptom: "No new users.", fix: "Apply.", contact: "https://phishing.test/help", facts: ["F2"] }],
    paths: [],
    contacts: [
      { label: "Guide", url: GUIDE_URL },
      { label: "Fake", url: "https://phishing.test/" },
    ],
  };
}
