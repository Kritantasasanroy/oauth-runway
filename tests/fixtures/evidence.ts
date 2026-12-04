import { FactSheet, type Extraction } from "@/investigation/facts";
import { PageSet } from "@/investigation/pages";

export const GUIDE_URL = "https://www.dropbox.com/developers/reference/developer-guide";

const guidePage = `# DBX Platform developer guide
When you start building an app on the DBX Platform, you’ll need to create a Dropbox app in the [Developer Console](https://www.dropbox.com/developers/apps).
When you first create a Dropbox API app, it's given **development status** and can only be linked to your own account.
Development apps can link up to 500 users before you must apply for production status.
Choose the narrowest permission your app needs when you create it.
Add an app icon on the Branding tab before you apply for production.
Production status is requested from the settings page of your app.
${"More guidance about scopes and branding follows. ".repeat(10)}`;

export { guidePage };

export function dropboxPages(): PageSet {
  return PageSet.of([{ candidate: { url: GUIDE_URL, title: "Developer guide", official: true }, content: guidePage }]);
}

export function dropboxExtraction(): Extraction {
  return {
    relevant: true,
    oauth_offered: "yes",
    facts: [
      {
        topic: "create_app",
        fact: "Apps are created in the Developer Console.",
        quote: "you'll need to create a Dropbox app in the Developer Console",
      },
      {
        topic: "pre_approval_limits",
        fact: "New apps start in development and link only your own account.",
        quote: "it's given development status and can only be linked to your own account",
      },
      {
        topic: "scopes",
        fact: "Pick the narrowest permission.",
        quote: "Choose the narrowest permission your app needs when you create it",
      },
      {
        topic: "review_steps",
        fact: "An app icon is needed before applying.",
        quote: "Add an app icon on the Branding tab before you apply for production",
      },
      {
        topic: "review_steps",
        fact: "Production is requested from the app settings.",
        quote: "Production status is requested from the settings page of your app",
      },
      {
        topic: "review_timeline",
        fact: "Dropbox approves apps within an hour.",
        quote: "every production request is approved within one hour",
      },
    ],
  };
}

export function dropboxSheet(): FactSheet {
  return FactSheet.verify(dropboxPages(), new Map([["S1", dropboxExtraction()]]));
}
