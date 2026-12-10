import nodemailer from "nodemailer";
import type { MailLocale, Mailer } from "./mailer";

// Malayalam and Hindi lines need native review before production use.
const COPY: Record<MailLocale, { subject: string; body: (code: string) => string }> = {
  "en-IN": {
    subject: "Your Sva sign-in code",
    body: (code) => `Your Sva sign-in code is ${code}. It works for 10 minutes. If you did not ask for it, ignore this email.`,
  },
  "ml-IN": {
    subject: "നിങ്ങളുടെ Sva സൈൻ-ഇൻ കോഡ്",
    body: (code) => `നിങ്ങളുടെ Sva സൈൻ-ഇൻ കോഡ് ${code} ആണ്. ഇത് 10 മിനിറ്റ് സാധുവാണ്. നിങ്ങൾ ആവശ്യപ്പെട്ടതല്ലെങ്കിൽ ഈ ഇമെയിൽ അവഗണിക്കുക.`,
  },
  "hi-IN": {
    subject: "आपका Sva साइन-इन कोड",
    body: (code) => `आपका Sva साइन-इन कोड ${code} है। यह 10 मिनट तक मान्य है। अगर आपने यह नहीं माँगा, तो इस ईमेल को अनदेखा करें।`,
  },
};

const INVITE: Record<MailLocale, { subject: string; body: (link: string) => string }> = {
  "en-IN": {
    subject: "You are invited to try Sva",
    body: (link) => `You are invited to try Sva early. Open ${link} and sign in with this email address. If you did not expect this, ignore this email.`,
  },
  "ml-IN": {
    subject: "നിങ്ങളെ Sva പരീക്ഷിക്കാൻ ക്ഷണിച്ചിരിക്കുന്നു",
    body: (link) => `നിങ്ങളെ Sva നേരത്തെ പരീക്ഷിക്കാൻ ക്ഷണിച്ചിരിക്കുന്നു. ${link} തുറന്ന് ഈ ഇമെയിൽ വിലാസം ഉപയോഗിച്ച് സൈൻ ഇൻ ചെയ്യുക. ഇത് പ്രതീക്ഷിച്ചിരുന്നില്ലെങ്കിൽ ഈ ഇമെയിൽ അവഗണിക്കുക.`,
  },
  "hi-IN": {
    subject: "आपको Sva आज़माने का निमंत्रण है",
    body: (link) => `आपको Sva जल्दी आज़माने का निमंत्रण है। ${link} खोलें और इसी ईमेल पते से साइन इन करें। अगर आपको इसकी उम्मीद नहीं थी, तो इस ईमेल को अनदेखा करें।`,
  },
};

export function smtpMailer(smtpUrl: string, from: string): Mailer {
  const transport = nodemailer.createTransport(smtpUrl);
  return {
    async sendOtp(email, code, locale) {
      const c = COPY[locale];
      await transport.sendMail({ from, to: email, subject: c.subject, text: c.body(code) });
    },
    async sendInvite(email, link, locale) {
      const c = INVITE[locale];
      await transport.sendMail({ from, to: email, subject: c.subject, text: c.body(link) });
    },
  };
}
