import { Link } from 'react-router-dom';
export default function Brand() {
  return (
    <Link to="/" className="xp-brand" aria-label="CreatorPilot home">
      <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="11" fill="#6347df" />
        <path fill="white" d="M6 16 30 6 21 30l-5-10 9-10-11 8z" />
      </svg>
      CreatorPilot
    </Link>
  );
}
