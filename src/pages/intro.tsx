import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { OttoLogo } from "../components/OttoLogo";
import { DEMO_SITE } from "../helpers/demoSite";
import { useAuth } from "../helpers/AuthProvider";
import { fakeMonth } from "../helpers/fakeMonth";
import { runSimulation } from "../helpers/runSimulation";
import { formatMoney as money } from "../helpers/formatMoney";
import { BalanceChart, levels } from "./simulation";
import s from "./intro.module.css";

const features = [
  {
    to: "/simulation",
    title: "Simulation",
    text: "Run a full month and read every decision OTTO makes, day by day.",
  },
  {
    to: "/grow",
    title: "Grow",
    text: "Find the cash you can spare after bills, then move it to savings.",
  },
  {
    to: "/future-you",
    title: "Future You",
    text: "Change one habit and compare where you land years from now.",
  },
  {
    to: "/approvals",
    title: "Approvals",
    text: "See upcoming charges line by line before you say yes.",
  },
  {
    to: "/subscriptions",
    title: "Subscriptions",
    text: "Spot every recurring charge and track the ones you cancel.",
  },
  {
    to: "/chat",
    title: "Chat",
    text: "Ask “can I afford a $60 ticket?” and get an answer from your own numbers.",
  },
];
const summary = [
  "Nobody steps in. Every bill and transfer goes through.",
  "OTTO points out trouble, but never touches your money.",
  "OTTO plans each move and waits for your yes.",
  "Routine moves happen on their own. Big ones wait for you.",
  "OTTO handles the month and shows you everything it did.",
];
export default function Intro() {
  const { user, ready, exploreAsGuest } = useAuth();
  const navigate = useNavigate();
  const [level, setLevel] = useState<0 | 1 | 2 | 3 | 4>(4);
  const result = useMemo(() => runSimulation(fakeMonth, level), [level]);
  const baseline = useMemo(() => runSimulation(fakeMonth, 0), []);
  useEffect(() => {
    document.title = "OTTO · Your money, looking ahead";
  }, []);
  const overdrawn = result.dailyBalances.filter((b) => b.checking < 0).length;
  const held = result.decisions
    .filter((d) => d.action === "hold_transfer")
    .reduce((sum, d) => sum + (d.amount || 0), 0);
  const moved = result.decisions.filter((d) => d.action === "move_bill").length;
  function open(to: string) {
    if (!user) exploreAsGuest();
    navigate(to);
  }
  return (
    <div className={s.frame}>
      <header className={s.bar}>
        <Link to="/">
          <OttoLogo inverse />
        </Link>
        {ready && !DEMO_SITE && (
          <nav aria-label="Account">
            {user ? (
              <Link className={s.solid} to="/overview">
                Open OTTO
              </Link>
            ) : (
              <>
                <Link className={s.quiet} to="/login">
                  Log in
                </Link>
                <Link className={s.solid} to="/signup">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        )}
      </header>
      <main>
        <section className={s.hero}>
          <div className={s.pitch}>
            <h1>Catch the overdraft before it happens.</h1>
            <p>
              OTTO is a money agent that looks a month ahead. It reschedules
              bills, holds suspicious transfers and moves spare cash to savings,
              with as much freedom as you give it.
            </p>
            <div className={s.actions}>
              {user ? (
                <Link className={s.solid} to="/overview">
                  Continue as {user.name} <ArrowRight size={16} />
                </Link>
              ) : DEMO_SITE ? (
                <button className={s.solid} onClick={() => open("/overview")}>
                  Explore the demo <ArrowRight size={16} />
                </button>
              ) : (
                <>
                  <Link className={s.solid} to="/signup">
                    Create an account <ArrowRight size={16} />
                  </Link>
                  <button className={s.quiet} onClick={() => open("/overview")}>
                    Explore the demo
                  </button>
                </>
              )}
            </div>
          </div>
          <figure className={s.preview}>
            <figcaption>
              <strong>You decide how much it does.</strong>
              <div
                className={s.picker}
                role="group"
                aria-label="Autonomy level"
              >
                {levels.map((item, i) => (
                  <button
                    key={item.name}
                    aria-pressed={level === i}
                    onClick={() => setLevel(i as typeof level)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
              <p>{summary[level]}</p>
              <span>
                One sample month <i /> With OTTO <i className={s.dashed} />{" "}
                Without
              </span>
            </figcaption>
            <BalanceChart
              baseline={baseline}
              current={result}
              day={30}
              initial={fakeMonth.checking}
            />
            <dl aria-live="polite">
              <div>
                <dt>Days overdrawn</dt>
                <dd className={overdrawn ? s.bad : undefined}>{overdrawn}</dd>
              </div>
              <div>
                <dt>Bills moved</dt>
                <dd>{moved}</dd>
              </div>
              <div>
                <dt>Suspicious money held</dt>
                <dd>{money(held)}</dd>
              </div>
            </dl>
          </figure>
        </section>
        <section className={s.features} aria-labelledby="features-title">
          <h2 id="features-title">What’s inside</h2>
          <ul>
            {features.map((f) => (
              <li key={f.to}>
                <button onClick={() => open(f.to)}>
                  <strong>
                    {f.title} <ArrowRight size={16} />
                  </strong>
                  <span>{f.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className={s.footer}>
        <span>Built by Raveena + Vedika · Technica 2026</span>
        <span>
          A student project using test data. OTTO isn’t a bank and never moves
          real money.
        </span>
      </footer>
    </div>
  );
}
