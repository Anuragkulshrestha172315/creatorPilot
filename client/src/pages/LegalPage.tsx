import { Link } from 'react-router-dom';
export default function LegalPage({ privacy = false }: { privacy?: boolean }) {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-16 leading-relaxed">
      <Link to="/" className="underline">
        CreatorPilot
      </Link>
      <h1 className="font-display text-4xl">{privacy ? 'Privacy policy' : 'Terms of use'}</h1>
      <p>
        <strong>Private beta draft · Owner review pending</strong>
      </p>
      {privacy ? (
        <>
          <p>
            We store profile details, saved video and channel IDs, public YouTube channel information, imported comments, transcripts,
            writing projects and usage records. Authorizing captions lets us retrieve captions for videos you
            own.
          </p>
          <p>
            When you connect YouTube, My YouTube and Discover read subscriptions, channel statistics,
            recent uploads and analytics directly from Google. My YouTube also reads visible subscribers.
            Discover ranks recent public uploads in your browser.
            The browser keeps the read-only access token in memory for your studio visit. Close private
            reports to clear that session. Public channel counts are recorded on days when channels are
            viewed, with a 30-day history.
          </p>
          <p>
            When you request AI assistance, relevant text is sent to Google Gemini. Avoid submitting sensitive
            material. You can export your data or delete your account in Profile. You can revoke access through Google.
          </p>
          <p>
            Review access in your{' '}
            <a className="underline" href="https://myaccount.google.com/permissions">
              Google account
            </a>
            . See the{' '}
            <a className="underline" href="https://policies.google.com/privacy">
              Google privacy policy
            </a>
            .
          </p>
          <p>
            Pending owner approval — contact details, subprocessors, retention periods and backup deletion
            schedule.
          </p>
        </>
      ) : (
        <>
          <p>
            Use CreatorPilot only with content you have permission to process. Protect your login and review
            generated scripts and source material for accuracy before publishing.
          </p>
          <p>
            CreatorPilot uses YouTube API Services. By using these features you agree to the{' '}
            <a className="underline" href="https://www.youtube.com/t/terms">
              YouTube Terms of Service
            </a>
            . Billing is for testing only.
          </p>
          <p>Pending owner approval — operator, contact, applicable jurisdiction and effective date.</p>
        </>
      )}
    </main>
  );
}
