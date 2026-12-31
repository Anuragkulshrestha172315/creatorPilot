import { usePreferences } from './Preferences';
import { Skeleton } from './Skeleton';
import { useCopy, LanguagePicker } from './ScriptLanguage';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useStudio } from '../services/studioApi';
import { useAppSelector } from '../store/hooks';
import { localized } from './localizedIdeas';
import { useBrief, useDuration, Direction, defaultBrief } from './Brief';
import { Icon, Login } from './UI';
import './home.css';

type Idea = { slug: string; format: typeof defaultBrief.format; title: string; text: string };
const ideas: Idea[] = [
  {
    slug: 'one-room',
    format: 'Tutorial',
    title: 'One room, three cinematic looks',
    text: `All three shots were filmed in this corner. The camera never moved.

First, face the window and hang a white sheet to soften the light. For the second look, turn sideways and put a dark jacket opposite the window to deepen the shadows. Now close the curtains and bounce a desk lamp off the wall behind you.

Play all three shots back to back. Which one would you use for a mystery scene?`,
  },
  {
    slug: 'no-scroll',
    format: 'Challenge',
    title: 'A morning without the algorithm',
    text: `What fills the first hour of your day when you take away the feed?

Tonight, leave your phone across the room with a notebook on top. Tomorrow, every time you reach for the phone, write down what you wanted to do. Keep calls on for emergencies. When the hour ends, separate that list into things you needed and things you reached for out of habit.

Which app would you put back first?`,
  },
  {
    slug: 'sound',
    format: 'Comparison',
    title: 'Can you hear the expensive mic?',
    text: `One of these clips is a phone. The other is a studio mic. Close your eyes and pick A or B.

Use the same sentence at the same distance and match the playback volume. Listen to the ends of the words. Can you hear the room echo after I stop talking? Now listen again, this time with the names on screen.

Did seeing the price change your pick?`,
  },
  {
    slug: 'tiny-game',
    format: 'Challenge',
    title: 'Build a game with just one button',
    text: `Can a single button make a game worth playing twice?

Start with a dot moving across a screen. Press once to reverse it. Too easy? Add a shrinking target. Now the longer you wait, the more points you can score, but one late tap ends the run.

Give it to a friend without explaining the rules. Watch what they try first. What would you add with a second button?`,
  },
  {
    slug: 'recipe',
    format: 'Tutorial',
    title: 'Turn leftover rice into crispy bites',
    text: `Listen to that crunch. The secret is a little patience.

Press cold cooked rice into a thin layer in a lightly oiled pan. Leave it alone until the edges go golden. Flip it in sections and cook until hot throughout. Cut the crispy layer into squares, add a spoonful of your favorite chutney and finish with a squeeze of lime.

Would you top yours with something spicy or something sweet?`,
  },
  {
    slug: 'memory',
    format: 'Explainer',
    title: 'Why your notes look familiar but feel forgotten',
    text: `Here’s a quick test. Close your notes and explain the last thing you read in one sentence.

Recognizing an answer on a page is different from finding it without a hint. Take a blank page, draw what you remember, then open your notes and fill the gaps in another color.

Tomorrow, start with the second color. Which detail came back first?`,
  },
  {
    slug: 'street',
    format: 'Story',
    title: 'The story hidden in one street sign',
    text: `Look up at the street sign you pass every day. Who picked that name?

Start with the oldest map you can find at your local library. Compare it with the street today. Follow one name that changed, check the date in a newspaper archive and ask a longtime resident what they remember.

Walk the same route again. What else have we stopped noticing?`,
  },
  {
    slug: 'design',
    format: 'Comparison',
    title: 'Two thumbnails, one second to choose',
    text: `You have one second. Which video would you click?

Both covers use the same photo. On the first, the title fights the background. On the second, one object fills the frame and three words set up a question. Shrink both covers to the size of a phone notification. What can you still read?

Vote A or B and tell me the first thing you saw.`,
  },
];
function draw(exclude: Idea[] = []) {
  const pool = ideas.filter((i) => !exclude.includes(i));
  return Array.from({ length: 3 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
}
export function IdeaShelf() {
  const { language, lang, t } = useCopy();
  const [list, setList] = useState(() => draw());
  return (
    <section lang={lang} aria-label={t('Script picks')}>
      <div className="xp-row xp-section">
        <h2>{t('Script picks')}</h2>
        <div className="xp-actions">
          <LanguagePicker />
          <button className="xp-btn" onClick={() => setList(draw(list))}>
            <Icon name="shuffle" />
            {t('New ideas')}
          </button>
        </div>
      </div>
      <div className="xp-picks">
        {list
          .map((i) => localized(i, language))
          .map((i) => (
            <Link className="xp-pick" key={i.slug} to={'/ideas/' + i.slug}>
              <span>
                <Icon name="spark" />
                {t(i.format)}
              </span>
              <h3>{i.title}</h3>
              <p>{i.text.split('\n')[0]}</p>
              <b>
                {t('Open & tailor')} <Icon name="arrow" />
              </b>
            </Link>
          ))}
      </div>
    </section>
  );
}
export function IdeaStudio() {
  const { slug } = useParams();
  const idea = ideas.find((i) => i.slug === slug);
  const user = useAppSelector((s) => s.auth.user);
  if (usePreferences().loading) return <Skeleton />;
  return idea ? <Workshop key={slug + ':' + user?.id} idea={idea} /> : <Navigate to="/" replace />;
}
const suggestions = [
  'Start with a question',
  'Add a surprising twist',
  'Make it funny',
  'Use an everyday example',
  'End with a cliffhanger',
];
type Turn = { request: string; reply: string; scriptId: string; content: string };
function Workshop({ idea: original }: { idea: Idea }) {
  const user = useAppSelector((s) => s.auth.user);
  const { language, lang, t } = useCopy();
  const idea = localized(original, language);
  const resume = useLocation().state?.resume;
  const [editedText, setText] = useState<string | undefined>(resume?.text);
  const [editedTopic, setTopic] = useState<string | undefined>(resume?.topic);
  const text = editedText ?? idea.text;
  const topic = editedTopic ?? idea.title;
  const [brief, change] = useBrief({ ...defaultBrief, format: idea.format }, resume?.brief);
  const [length, setLength] = useDuration('short', resume?.length);
  const [request, setRequest] = useState<string>(resume?.request ?? '');
  const [turns, add] = useState<Turn[]>([]);
  const [copied, copy] = useState('');
  const submitted = useRef('');
  const thread = useRef<HTMLDivElement>(null);
  const { act, busy, output, status } = useStudio<never>('');
  useEffect(() => {
    if (!output.scriptId || !output.content) return;
    add((old) => [
      ...old,
      { request: submitted.current, reply: output.reply, scriptId: output.scriptId, content: output.content },
    ]);
    setText(output.content);
    setRequest('');
    copy('');
  }, [output]);
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [turns]);
  return (
    <>
      <Link to="/" className="xp-back">
        <Icon name="back" />
        {t('Discover')}
      </Link>
      <div className="xp-intro" lang={lang}>
        <div>
          <h1>{t('Script workshop')}</h1>
          <p>{t('Edit the script or describe what you want to change.')}</p>
        </div>
        <LanguagePicker disabled={busy} />
      </div>
      <div className="xp-columns" lang={lang}>
        <section className="xp-box xp-compose">
          <label>
            {t('Video topic')}
            <input
              className="xp-input"
              value={topic}
              disabled={busy}
              maxLength={350}
              onChange={(e) => setTopic(e.target.value)}
            />
          </label>
          <label>
            {t('Script')}
            <textarea
              rows={13}
              value={text}
              disabled={busy}
              maxLength={12000}
              onChange={(e) => {
                setText(e.target.value);
                copy('');
              }}
            />
          </label>
          <div className="xp-row">
            <span>
              {text.trim().split(/\s+/).filter(Boolean).length} {t('words')}
            </span>
            <button
              className="xp-btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  copy(t('Copied'));
                } catch {
                  copy(t('Select the text to copy manually.'));
                }
              }}
            >
              {t('Copy script')}
            </button>
          </div>
          <span role="status">{copied}</span>
          {turns.length > 0 && (
            <label>
              {t('Restore a version')}
              <select
                value=""
                disabled={busy}
                onChange={(e) => {
                  const value = e.target.value;
                  if (!value) return;
                  const next =
                    value === 'starter' ? idea.text : turns.find((t) => t.scriptId === value)?.content;
                  if (
                    next &&
                    next !== text &&
                    confirm(t('Replace the text in the workshop? Saved drafts stay in your library.'))
                  ) {
                    setText(value === 'starter' ? undefined : next);
                    copy('');
                  }
                }}
              >
                <option value="">{t('Choose a version\u2026')}</option>
                <option value="starter">{t('Original starter')}</option>
                {turns.map((turn, i) => (
                  <option key={turn.scriptId} value={turn.scriptId}>
                    {t('Version')} {i + 1}
                  </option>
                ))}
              </select>
            </label>
          )}
          <fieldset disabled={busy}>
            <Direction brief={brief} change={change} length={length} setLength={setLength} />
          </fieldset>
        </section>
        <form
          className="xp-box xp-compose xp-chat"
          onSubmit={(e) => {
            e.preventDefault();
            if (!user || busy || !topic.trim() || !text.trim()) return;
            submitted.current = request.trim() || t('Polish this script using my settings.');
            void act('explore/scripts', 'POST', {
              topic,
              length,
              brief,
              adaptation: {
                text,
                request: submitted.current,
                history: turns.slice(-4).map((t) => t.request),
              },
            });
          }}
        >
          <h2>{t('Script assistant')}</h2>
          <p>
            {t(
              'Each message uses one AI chat request and saves a draft with a production kit. Chat history and unsent edits stay on this page.',
            )}
          </p>
          <div className="xp-thread" ref={thread} role="log" aria-label={t('Script conversation')}>
            {turns.map((turn, n) => (
              <div key={turn.scriptId}>
                <p>{turn.request}</p>
                <div>{turn.reply}</div>
                <Link className="xp-back" target="_blank" rel="noopener" to={'/scripts/' + turn.scriptId}>
                  {t('Open version')} {n + 1} {t('& kit →')}
                </Link>
              </div>
            ))}
          </div>
          <div className="xp-prompts">
            {suggestions.map(t).map((s) => (
              <button
                key={s}
                type="button"
                className="xp-compare"
                disabled={busy}
                onClick={() => setRequest((r) => [r, s].filter(Boolean).join('. ').slice(0, 600))}
              >
                {s}
              </button>
            ))}
          </div>
          <label>
            {t('Message')}
            <textarea
              rows={4}
              value={request}
              maxLength={600}
              disabled={busy}
              placeholder={t('Rewrite this for students in Hinglish. Keep the first line.')}
              onChange={(e) => setRequest(e.target.value)}
            />
          </label>
          {user ? (
            <button className="xp-btn primary" disabled={busy || !text.trim() || !topic.trim()}>
              <Icon name="spark" />
              {t(busy ? 'Rewriting…' : request.trim() ? 'Send & rewrite' : 'Apply settings')}
            </button>
          ) : (
            <Login
              label={t('Sign in to tailor')}
              resume={{ text: editedText, topic: editedTopic, brief, length, request }}
            />
          )}
          {status}
        </form>
      </div>
    </>
  );
}
