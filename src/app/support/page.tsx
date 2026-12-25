import React from "react";

export const metadata = {
  title: "Support — VelaOS",
  description: "Support and Help Center for VelaOS by Red Reishi LLC",
};

export default function SupportPage() {
  return (
    <main className="min-h-screen bg-[#2E254B] text-slate-100 px-6 py-12">
      <div className="max-w-3xl mx-auto space-y-6 bg-[#3B3060]/80 border border-[#56458A] rounded-2xl p-8">
        <h1 className="text-3xl font-bold text-white">VelaOS Support</h1>
        <p className="text-purple-100/90 leading-relaxed">
          Need assistance with VelaOS, enterprise onboarding, SSO/SAML setup, billing, or account deletion?
          Contact the Red Reishi LLC support team and we will respond within one business day.
        </p>
        <div className="space-y-2 text-purple-100">
          <p>
            <strong>Email:</strong>{" "}
            <a className="underline text-purple-200" href="mailto:redreishilife+velaos@gmail.com">
              redreishilife+velaos@gmail.com
            </a>
          </p>
          <p><strong>Publisher:</strong> Red Reishi LLC</p>
          <p>
            <strong>Privacy Policy:</strong>{" "}
            <a className="underline text-purple-200" href="/privacy">/privacy</a>
          </p>
          <p>
            <strong>Terms of Use (EULA):</strong>{" "}
            <a
              className="underline text-purple-200"
              href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
              target="_blank"
              rel="noreferrer"
            >
              Apple Standard EULA
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
