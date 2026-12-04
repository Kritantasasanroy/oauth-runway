import type { GuideRecord } from "@/guides/schema";

const guideUrl = "https://www.dropbox.com/developers/reference/developer-guide";

export function dropboxRecord(): GuideRecord {
  return {
    schemaVersion: 1,
    slug: "dropbox",
    name: "Dropbox",
    provider: "Dropbox",
    website: "https://www.dropbox.com",
    category: "Files & docs",
    composioToolkit: "dropbox",
    status: "reviewed",
    checkedOn: "2026-12-04",
    oauth: "offered",
    confidence: "high",
    summary: "New apps start in development. Apply for production before linking freezes.",
    assumes: "A product whose customers connect their own Dropbox accounts.",
    approval: {
      gate: "limited_until_approved",
      gateFacts: ["F1"],
      admin: "never",
      adminFacts: [],
      flags: { businessVerification: false, feeOrPaidPlan: false, demoVideo: false, verifiedDomain: false },
      flagFacts: [],
      wait: { minBusinessDays: null, maxBusinessDays: null, note: "Within a few business days", facts: ["F1"] },
      milestones: [{ text: "50 linked users", facts: ["F1"] }],
    },
    beforeApproval: [{ text: "Up to 500 linked users in development.", facts: ["F1"] }],
    phases: [
      {
        phase: "create",
        steps: [
          {
            id: "s1",
            title: "Create the app",
            detail: "Open the App Console and create a scoped app.",
            link: guideUrl,
            minutes: { min: 5, max: 10 },
            facts: ["F1"],
          },
        ],
      },
      {
        phase: "submit",
        steps: [
          {
            id: "s2",
            title: "Apply for production",
            detail: "Add an icon and describe your API use.",
            link: null,
            minutes: { min: 30, max: 45 },
            facts: ["F1"],
          },
        ],
      },
    ],
    reviewNeeds: [{ text: "Branding guidelines and narrow permissions.", facts: ["F1"] }],
    blockers: [
      {
        title: "Linking frozen",
        symptom: "New users cannot link.",
        fix: "Apply for production.",
        contact: guideUrl,
        facts: ["F1"],
      },
    ],
    paths: [],
    contacts: [{ label: "Developer guide", url: guideUrl }],
    sources: [{ id: "S1", url: guideUrl, title: "Developer guide", official: true }],
    facts: [
      {
        id: "F1",
        sourceId: "S1",
        topic: "pre_approval_limits",
        text: "Development apps can link up to 500 users.",
        quote: "your app can link up to 500 users while in development status",
        verified: true,
      },
    ],
    composio: null,
  };
}
