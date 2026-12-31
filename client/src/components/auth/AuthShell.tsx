import { ThemeToggle } from '../../explorer/Theme';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Brand from '../Brand';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export default function AuthShell({ eyebrow, title, description, children }: AuthShellProps) {
  return (
    <div className="xp xp-auth">
      <header>
        <div className="xp-shell xp-head">
          <Brand />
          <div className="xp-account">
            <ThemeToggle />{' '}
            <Link className="xp-btn" to="/">
              Explore channels
            </Link>
          </div>
        </div>
      </header>
      <main className="xp-shell">
        <section className="xp-box">
          <strong>{eyebrow}</strong>
          <h1>{title}</h1>
          <p>{description}</p>
          <div className="mt-6">{children}</div>
        </section>
        <div className="text-center text-sm">
          <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link>
        </div>
      </main>
    </div>
  );
}
