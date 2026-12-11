// Site-wide configuration for Sva's consumer product site.
const owner = "moneytosms";
const repoName = "Sva";

export default {
  name: "Sva",
  tagline: "Your health, in your words.",
  description:
    "Keep track of your family's medicines, doctor instructions, and checkups by voice in Malayalam, Hindi, and English, with records kept safely on your phone.",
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
    "Early access with sample records shown. Sva is not a medical device, does not give medical advice, and does not replace calling 112.",
};
