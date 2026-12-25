import React from "react";

export const metadata = {
  title: "Privacy Policy — VelaOS",
  description: "Privacy Policy for VelaOS by Red Reishi LLC",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#2E254B] text-slate-100 px-6 py-12">
      <div className="max-w-3xl mx-auto space-y-6 bg-[#3B3060]/80 border border-[#56458A] rounded-2xl p-8">
        <h1 className="text-3xl font-bold text-white">VelaOS Privacy Policy</h1>
        <p className="text-sm text-purple-200">Effective Date: December 2026 &middot; Publisher: Red Reishi LLC</p>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">1. Information We Collect</h2>
          <p className="text-purple-100/90 leading-relaxed">
            VelaOS collects only the information necessary to provide corporate operations, marketing analytics,
            workforce coordination, and customer concierge services, including organization profile details,
            account credentials, operational records you submit, and standard technical diagnostics.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">2. How We Use Information</h2>
          <p className="text-purple-100/90 leading-relaxed">
            We use collected information strictly to operate, secure, and improve VelaOS, authenticate users,
            deliver real-time dashboards and notifications, and maintain audit and compliance logs. We do not
            sell personal data or use customer operational records for third-party advertising.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">3. Security &amp; Data Retention</h2>
          <p className="text-purple-100/90 leading-relaxed">
            All traffic is encrypted in transit via HTTPS/TLS with strict transport security headers.
            Enterprise tenants may request data export or deletion at any time by contacting support.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold text-white">4. Contact Us</h2>
          <p className="text-purple-100/90 leading-relaxed">
            Red Reishi LLC &middot; Email:{" "}
            <a className="underline text-purple-200" href="mailto:redreishilife+velaos@gmail.com">
              redreishilife+velaos@gmail.com
            </a>{" "}
            &middot; Terms of Use (Apple Standard EULA):{" "}
            <a
              className="underline text-purple-200"
              href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
              target="_blank"
              rel="noreferrer"
            >
              apple.com/legal/internet-services/itunes/dev/stdeula
            </a>
          </p>
        </section>
      </div>
    </main>
  );
}
