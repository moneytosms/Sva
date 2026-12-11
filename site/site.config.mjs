// Site-wide configuration for Sva's public landing page and guide.
const owner = "moneytosms";
const repoName = "Sva";

export default {
  name: "Sva",
  tagline: "Your health, in your words.",
  description:
    "Sva turns what a doctor says into a care plan you verify and follow by voice in Malayalam, Hindi, and English, with your health records kept on your device.",
  owner,
  repoName,
  branch: "main",
  repoUrl: `https://github.com/${owner}/${repoName}`,
  // GitHub Pages defaults to https://moneytosms.github.io/Sva/.
  // Apex builds pass SITE_BASE="" and SITE_URL="https://sva.example".
  site: process.env.SITE_URL ?? `https://${owner}.github.io`,
  base: process.env.SITE_BASE ?? `/${repoName}`,
  appUrl: process.env.PUBLIC_APP_URL ?? `https://github.com/${owner}/${repoName}#quick-start`,
  apkUrl: process.env.PUBLIC_APK_URL ?? `https://github.com/${owner}/${repoName}/releases/latest`,
  footnote:
    "Early access with synthetic data only. Sva is not a medical device, does not give medical advice, and does not replace calling 112.",
  guide: ["README.md"],
  guideRoot: "README.md",
};
