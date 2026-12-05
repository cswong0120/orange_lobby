"use client";
import gsap from "gsap";
import { Gift } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { CardView } from "../../../cards";
import { reelTimings } from "../../../layout";
import { columnsFor, deckFit, MARQUEE_HOLD_MS, TENSE_S } from "../../../marquee";
import type { Synth } from "../../../sound";
import type { DisplayState, Person } from "../../../wire";
import { useServerNow } from "../../usePoll";
import { JointWinners, WinnerCard } from "../WinnerCard";
import { createAmbient, type Ambient } from "./ambient";
import css from "./marquee.module.css";
import { createReel, type Label, type Reel } from "./reel";

/** The LED canvas (D284). */
const W = 1920;
const H = 1080;
// Every machine has the same frame, however many share the screen: `U` sizes the band of bulbs (15U), the housing
// (5U), and the bulbs themselves. The lever scales with the cabinet; it is LEVER_AT_16 tall at 16px to the em.
const U = 0.8;
const FRAME = 40 * U;
const LEVER_AT_16 = 240;
const WIND_UP_S = 0.35; // the reel's nudge back before it spins (reel.ts)

const frames = () => new Promise((ready) => requestAnimationFrame(() => requestAnimationFrame(ready)));

/**
 * A slot machine or card round in the marquee look (D1051), from thecohub's lucky draw: one marquee slot machine
 * per winner, its lever pulled and its bulbs chasing as the reels spin, the room dimming, a flash and a spotlight
 * as they land. The reels land when the spin ends on the server's clock, as the 3D reels do; they hold the winners
 * a moment, then the winner card comes up. A card round's machine waits with "?" on every face (D317), lands on
 * the participant and holds them until the host shows the cards; the cards are dealt, and the picked one flies to
 * the middle, trembles while it gathers light, and turns. The host console sets the frame and the machines' size,
 * spacing and position; the LED follows on its next poll. More winners than reels never reach here (DrawScreen).
 */
export function MarqueeDraw({ state, offset, synth }: { state: DisplayState; offset: number; synth: Synth }) {
  const s = state.stage;
  const d = state.draw!;
  const m = d.marquee;
  const isCards = d.format === "cards";
  const keyed = state.look.kind === "green";
  // The draw's own picture or video stays in full view: the room never darkens over it (the host's dim slider still does).
  const pictured = state.look.kind === "image" || state.look.kind === "video";
  const now = useServerNow(offset, 200, s.phase === "draw_reveal");

  // The last spin seen on this screen: its winners stay on the reels a moment into the reveal. A screen loaded
  // mid-reveal never saw it, and goes straight to the winner card.
  const [spin, setSpin] = useState<{ key: string; endsAt: number; reels: number } | null>(null);
  if (s.phase === "draw_spinning" && s.endsAt !== null && spin?.key !== s.key) setSpin({ key: s.key, endsAt: s.endsAt, reels: Math.max(1, d.targets?.length ?? 1) });
  // A slot draw set to keep its winners on the machines (D1053) never moves on to the winners list: the reveal sends
  // every winner again as targets, so the machines hold them all, however this screen got here.
  const kept = s.phase === "draw_reveal" && !isCards && m.hold ? d.targets ?? [] : [];
  const holding = kept.length > 0
    || (s.phase === "draw_reveal" && spin !== null && now < spin.endsAt + MARQUEE_HOLD_MS && (d.winners?.length ?? 0) > 0);

  const slots = d.cards?.slots ?? [];
  const cardsLeft = slots.filter((c) => !c.taken).length;
  const deck = isCards && (s.phase === "draw_card_pick" || s.phase === "draw_card_reveal");
  const machine = !deck && (s.phase !== "draw_reveal" || holding) && !(isCards && s.phase === "draw_ready" && d.cards && cardsLeft === 0);
  // A card round's waiting reels show "?" on every face, one per person the next spin draws (D1056); every other
  // reel turns through names.
  const waiting = isCards && s.phase === "draw_ready";
  const count = s.phase === "draw_spinning" || s.phase === "draw_card_landed" ? Math.max(1, d.targets?.length ?? 1)
    : waiting ? Math.max(1, Math.min(d.batch, cardsLeft)) : kept.length > 0 ? kept.length : holding ? spin!.reels : Math.max(1, d.batch);

  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const cabs = useRef<(HTMLDivElement | null)[]>([]);
  const wins = useRef<(HTMLDivElement | null)[]>([]);
  const bulbs = useRef<(HTMLDivElement | null)[]>([]);
  const arms = useRef<(HTMLSpanElement | null)[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ambient = useRef<Ambient | null>(null);
  const veil = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const reels = useRef<Reel[]>([]);
  const shown = useRef<Label[]>([]); // what the reels landed on, kept when they are rebuilt
  const busy = useRef(false);
  const live = <T,>(list: (T | null)[]) => list.filter((one): one is T => one !== null);

  // LED pixels for a point on the screen: the canvas is scaled to fit the display (DisplayClient).
  const toCanvas = (r: DOMRect) => {
    const box = root.current!.getBoundingClientRect();
    const k = box.width / W || 1;
    return { x: (r.left - box.left) / k, y: (r.top - box.top) / k, w: r.width / k, h: r.height / k };
  };

  // Sizes `count` machines to fit together, fills their reels, and strings their bulbs.
  const build = useEffectEvent(() => {
    const box = grid.current;
    if (!box || busy.current) return;
    const single = count === 1;
    const cols = columnsFor(count);
    const rows = Math.ceil(count / cols);
    const gap = m.spacing;
    const [w, h] = [W * 0.92, H * 0.62];
    // Each row is the cabinet plus the knob's headroom above it (5.5em of the lever, a third of the cabinet).
    const room = (h - (rows - 1) * gap) / rows / (1 + (5.5 / LEVER_AT_16) * 16);
    const winH = Math.max(48, Math.min(single ? 220 : 150, room - FRAME));
    const cabH = winH + FRAME;
    const leverEm = (cabH / LEVER_AT_16) * 16;
    const cabW = Math.min(single ? 820 : 520, (w - (cols - 1) * gap) / cols - leverEm * 3.75);
    box.style.setProperty("--gap", `${gap}px`);
    box.style.setProperty("--u", String(U));
    box.style.setProperty("--cab-w", `${cabW}px`);
    // Rows hold `cols` machines, no more, so four sit two by two rather than three and one.
    box.style.maxWidth = `${cols * (cabW + leverEm * 3.75) + (cols - 1) * gap + 1}px`;
    box.style.setProperty("--lever-em", `${leverEm}px`);
    box.style.setProperty("--win-h", `${winH}px`);
    // One big reel shows slices of the names above and below; a small one mostly its own name, so it reads.
    box.style.setProperty("--face-h", `${winH / (single ? 2.1 : 1.45)}px`);
    box.style.setProperty("--font", `${Math.max(14, Math.min(single ? 60 : 34, winH / (single ? 3.6 : 2.6), cabW / 11))}px`);
    reels.current.forEach((reel) => reel.still());
    const names = waiting ? [{ name: "?" }] : shuffled(d.sample.map(labelOf));
    reels.current = live(wins.current).map((win, i) => {
      const reel = createReel(win, names, { cyl: css.cyl, face: css.face, hit: css.hit });
      if (shown.current[i]) reel.show(shown.current[i]);
      else if (!waiting) reel.idle();
      return reel;
    });
    live(cabs.current).forEach((cab, i) => buildBulbs(cab, bulbs.current[i]!, U));
  });
  useEffect(() => {
    if (!machine) return;
    build();
    return () => reels.current.forEach((reel) => reel.still());
  }, [machine, count, waiting, m.spacing]);

  useEffect(() => {
    if (keyed) return;
    const show = createAmbient(canvas.current!, false, pictured);
    ambient.current = show;
    return () => show.stop();
  }, [keyed, pictured]);

  const setLights = (on: string, off: string) => live(cabs.current).forEach((cab) => { cab.classList.remove(off); cab.classList.add(on); });
  const spotAt = (x: number, y: number, opacity: number) => {
    gsap.set(spot.current, { left: x, top: y });
    gsap.fromTo(spot.current, { scale: 0.6 }, { opacity, scale: 1, duration: 0.9, ease: "power3.out", overwrite: true });
  };

  // The reels have landed (or a screen loaded after they did): the winners lit, a flash, the spotlight.
  function landed(names: Label[], fx: boolean) {
    shown.current = names;
    reels.current.forEach((reel, i) => names[i] && reel.show(names[i]));
    setLights(css.won, css.fast);
    if (!fx) return;
    ambient.current?.energy(0.8, 2);
    gsap.fromTo(flash.current, { opacity: names.length === 1 ? 0.6 : 0.4 }, { opacity: 0, duration: 0.9, ease: "power2.out", overwrite: true });
    const all = grid.current && toCanvas(grid.current.getBoundingClientRect());
    if (all) spotAt(all.x + all.w / 2, all.y + all.h / 2, 0.85);
  }

  // A new spin: the levers pull, the room dims, and each reel spins to land on its winner when the server says.
  const play = useEffectEvent(async () => {
    const targets = d.targets ?? [];
    const names = targets.map(labelOf);
    // A card round's "Not here": only the emptied machine spins; the rest keep their people (D1056).
    const only = d.respin;
    const endsAt = s.endsAt ?? 0;
    const spinMs = d.spinMs ?? 3000;
    const at = Date.now() + offset;
    shown.current = [];
    await frames(); // the machines laid out again, for this many winners
    if (endsAt - at < 600) return landed(names, false); // loaded at the very end of the spin
    busy.current = true;
    ambient.current?.energy(1.5, 0.6);
    gsap.to(spot.current, { opacity: 0, duration: 0.4, overwrite: true });
    gsap.to(veil.current, { opacity: 0.6, duration: 0.8 });
    const levers = live(arms.current).filter((_, i) => only === null || i === only);
    gsap.timeline().to(levers, { rotationX: 165, duration: 0.25, ease: "power2.in" }).to(levers, { rotationX: 0, duration: 0.7, ease: "back.out(2)" });
    setLights(css.fast, css.won);
    const timings = reelTimings(reels.current.length, endsAt, spinMs);
    const windows = live(wins.current);
    await Promise.all(reels.current.map((reel, i) => {
      if (only !== null && i !== only) return void reel.show(names[i] ?? { name: "" });
      const t = timings[i];
      const start = t.stopAt - t.spinMs;
      const from = Math.max(at, start);
      return reel
        .spinTo(names[i] ?? { name: "" }, {
          delay: Math.max(0, start - at) / 1000,
          duration: Math.max(0.4, (t.stopAt - from) / 1000 - WIND_UP_S),
          turns: names.length === 1 ? 6 : 4,
        })
        .then(() => {
          synth.play("clunk");
          const win = windows[i] && toCanvas(windows[i].getBoundingClientRect());
          if (win) ambient.current?.burst(win.x + win.w / 2, win.y + win.h / 2, names.length === 1 ? 1.5 : 0.6);
        });
    }));
    busy.current = false;
    landed(names, true);
  });

  // Back to rest: the machine turns slowly through the names (or waits on "?") until the next spin.
  const rest = useEffectEvent(() => {
    shown.current = [];
    live(cabs.current).forEach((cab) => cab.classList.remove(css.won, css.fast));
    ambient.current?.pull(null);
    ambient.current?.energy(0.35, 2);
    gsap.to([veil.current, spot.current], { opacity: 0, duration: 1.2, overwrite: true });
    // The last winners leave the reels and they turn through names again (D1064), even when the next prize has as
    // many machines and the layout effect would not rebuild them.
    if (machine) build();
  });

  // Each new stage step.
  const step = useEffectEvent(() => {
    if (s.phase === "draw_spinning") return void play();
    if (s.phase === "draw_ready") return rest();
    // A card round's participant, held on the machine; a reload lands straight there.
    if (s.phase === "draw_card_landed" && shown.current.length === 0) landed((d.targets ?? []).map(labelOf), false);
    // Kept winners: every one lit on its reel (still spinning ones land on their own and light up then).
    if (kept.length > 0 && !busy.current) landed(kept.map(labelOf), false);
  });
  useEffect(() => step(), [s.key]);

  const heading = s.game?.title || null;
  const prize = isCards ? null : d.prize;
  const done = isCards && s.phase === "draw_ready" && d.cards && cardsLeft === 0;
  return (
    <div ref={root} className={`${css.stage} ${keyed ? css.keyed : ""} ${pictured ? css.pictured : ""} font-game`} style={{ "--dim": m.dim / 100 } as React.CSSProperties}>
      <div aria-hidden className={css.veil} ref={veil} />
      <canvas aria-hidden className={css.ambient} ref={canvas} />
      <div aria-hidden className={css.spot} ref={spot} />
      {s.phase === "draw_reveal" && !holding ? (
        <Winners state={state} />
      ) : (
        <>
          {m.heading && (heading || prize) && !done && (
            // Faded while a card is turned, so the card in the middle stands clear of the title behind it.
            <header className={css.head} style={{ opacity: s.phase === "draw_card_reveal" ? 0 : 1, transition: "opacity 0.6s" }}>
              {heading && <h1 className={css.title}>{heading}</h1>}
              {prize && <p className={css.prize}>{prize}</p>}
            </header>
          )}
          {done && <p className={css.done}>All cards dealt 🎉</p>}
          {deck && (
            <Deck slots={slots} picked={s.phase === "draw_card_reveal" ? d.cards?.picked ?? null : null} frame={m.frame} cardBack={d.cardBack} cardFace={d.cardFace}
              synth={synth} ambient={ambient} veil={veil} spot={spot} flash={flash} toCanvas={toCanvas} />
          )}
          {machine && (
            <div className={`${css.machines} ${css[m.frame]}`} ref={grid}
              style={{ transform: `translate(${(m.x * W) / 100}px, ${(m.y * H) / 100}px) scale(${m.size / 100})` }}>
              {Array.from({ length: count }, (_, i) => (
                <div className={css.rig} key={i}>
                  <div aria-hidden className={css.cab} ref={(el) => void (cabs.current[i] = el)}>
                    <div className={css.bulbs} ref={(el) => void (bulbs.current[i] = el)} />
                    <div className={css.housing}>
                      <div className={css.win} ref={(el) => void (wins.current[i] = el)} />
                    </div>
                  </div>
                  <span aria-hidden className={css.lever}>
                    <span className={css.hub} />
                    <span className={css.arm} ref={(el) => void (arms.current[i] = el)}>
                      <span className={css.ball} />
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <div aria-hidden className={css.flash} ref={flash} />
    </div>
  );
}

function Winners({ state }: { state: DisplayState }) {
  const d = state.draw!;
  const winners = d.winners ?? [];
  if (winners.length === 0) return <div className="flex h-full items-center justify-center text-7xl">No one left to draw</div>;
  if (winners.length === 1) return <WinnerCard label="Winner" name={winners[0].name} company={winners[0].company} prize={d.prize} prizeImage={d.prizeImage} />;
  return <JointWinners title="Winners" winners={winners} prize={d.prize} prizeImage={d.prizeImage} />;
}

type Refs = {
  ambient: React.RefObject<Ambient | null>;
  veil: React.RefObject<HTMLDivElement | null>;
  spot: React.RefObject<HTMLDivElement | null>;
  flash: React.RefObject<HTMLDivElement | null>;
  toCanvas: (r: DOMRect) => { x: number; y: number; w: number; h: number };
};

/**
 * The card round's face-down cards, numbered, sized to share the screen and glowing in the frame preset's colour.
 * Dealt onto the screen as they appear; when the host taps the card called out, it lifts, flies to the middle and
 * hangs there, trembling harder as the light gathers into it and it twice nearly turns; then a flash, and it flips
 * to show its prize while the others fade back. A taken card leaves the table; the one being turned stays.
 */
function Deck({ slots, picked, frame, cardBack, cardFace, synth, ...fx }: Refs & {
  slots: CardView[]; picked: number | null; frame: string; cardBack: string | null; cardFace: string | null; synth: Synth;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cards = slots.filter((c) => !c.taken || c.no === picked);
  const n = cards.length;
  const turned = picked === null ? null : cards.find((c) => c.no === picked) ?? null;

  useEffect(() => {
    const deck = box.current!;
    const gap = 24;
    const { width, cols } = deckFit(n, W * 0.92, H * 0.6, gap);
    const w = Math.min(240, width);
    deck.style.setProperty("--card-w", `${w}px`);
    deck.style.setProperty("--card-gap", `${gap}px`);
    deck.style.maxWidth = `${cols * (w + gap)}px`;
  }, [n]);

  // Dealt once, as the cards come up. From and to, and undone on cleanup, so a remount never starts half-dealt.
  useEffect(() => {
    const list = box.current!.children;
    const deal = gsap.fromTo(list, { y: 90, rotationX: -50, opacity: 0 },
      { y: 0, rotationX: 0, opacity: 1, clearProps: "opacity", duration: 0.7, ease: "back.out(1.5)", stagger: { amount: Math.min(0.9, list.length * 0.05) } });
    synth.play("whoosh");
    return () => void deal.revert();
  }, [synth]);

  const flip = useEffectEvent(() => {
    const card = box.current?.querySelector<HTMLElement>(`[data-card="${picked}"]`);
    if (!card) return;
    const inner = card.firstElementChild as HTMLElement;
    const r = fx.toCanvas(card.getBoundingClientRect());
    const grow = Math.min((H * 0.6) / r.h, (W * 0.4) / r.w);
    const [cx, cy] = [W / 2, H * 0.47];
    // The card's own transform is in the canvas's pixels too, as nothing between them is scaled.
    const shake = { a: 0 };
    const jitter = () => void gsap.set(inner, { x: gsap.utils.random(-1, 1) * shake.a * r.w * 0.03, rotationZ: gsap.utils.random(-1, 1) * shake.a * 2.5 });
    card.style.zIndex = "4";
    gsap.set(fx.spot.current, { left: cx, top: cy });
    synth.play("lift");
    const tl = gsap.timeline()
      .to(card, { y: -r.h * 0.12, scale: 1.08, duration: 0.35, ease: "power2.out", overwrite: "auto" })
      .to(fx.veil.current, { opacity: 0.9, duration: 1.2 }, 0)
      .to(card, { x: cx - (r.x + r.w / 2), y: cy - (r.y + r.h / 2), scale: grow, duration: 0.9, ease: "power3.inOut" })
      .addLabel("tense")
      .add(() => { fx.ambient.current?.pull({ x: cx, y: cy }); fx.ambient.current?.energy(1.8, TENSE_S); synth.play("drumroll", TENSE_S * 1000); }, "tense")
      .to(shake, { a: 1, duration: TENSE_S - 0.05, ease: "power2.in", onUpdate: jitter }, "tense")
      .fromTo(card, { "--charge": 0 }, { "--charge": 1, duration: TENSE_S, ease: "power2.in" }, "tense")
      .fromTo(fx.spot.current, { opacity: 0, scale: 0.4 }, { opacity: 0.45, scale: 0.7, duration: TENSE_S, ease: "power1.in", overwrite: true }, "tense")
      // It nearly turns, twice, the second time further.
      .to(inner, { rotationY: 24, duration: 0.3, ease: "power2.out", yoyo: true, repeat: 1 }, "tense+=1")
      .to(inner, { rotationY: 42, duration: 0.28, ease: "power2.out", yoyo: true, repeat: 1 }, "tense+=2.2")
      .addLabel("open", `tense+=${TENSE_S}`)
      .add(() => { fx.ambient.current?.pull(null); fx.ambient.current?.burst(cx, cy, 1.8); fx.ambient.current?.energy(0.8, 2); synth.play("flip"); }, "open")
      .set(inner, { x: 0, rotationZ: 0 }, "open")
      .fromTo(fx.flash.current, { opacity: 0.95 }, { opacity: 0, duration: 1, ease: "power2.out", immediateRender: false }, "open")
      .to(inner, { rotationY: 180, duration: 0.7, ease: "back.out(1.6)" }, "open")
      .to(card, { "--charge": 0.5, duration: 0.8 }, "open")
      .to(fx.spot.current, { opacity: 1, scale: 1, duration: 0.8, ease: "power3.out" }, "open")
      .add(() => synth.play("fanfare"));
    return tl;
  });
  useEffect(() => {
    if (picked === null) return;
    const tl = flip();
    return () => {
      tl?.kill();
      // The stage may be gone already (host left the draw mid-reveal); its layers then are null.
      gsap.to([fx.veil.current, fx.spot.current].filter(Boolean), { opacity: 0, duration: 0.6 });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per picked card; the refs are stable
  }, [picked]);

  return (
    <div className={`${css.deck} ${css[frame]} ${turned ? css.revealing : ""}`} ref={box}>
      {cards.map((c) => (
        <div aria-hidden={turned?.no !== c.no || undefined} className={`${css.card} ${turned?.no === c.no ? css.chosen : ""}`} data-card={c.no} key={c.no}>
          <span className={css.inner}>
            <span className={css.back}>
              {cardBack ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- an organiser upload; see IdleScreen */}
                  <img alt="" src={cardBack} />
                  <span className={css.no}>{c.no}</span>
                </>
              ) : <CardFrame no={c.no} />}
            </span>
            <span className={css.front}>
              {/* eslint-disable-next-line @next/next/no-img-element -- an organiser upload; see IdleScreen */}
              {cardFace ? <img alt="" className={css.art} src={cardFace} /> : <CardFrame />}
              {turned?.no === c.no && c.prize && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- an organiser upload; see IdleScreen */}
                  {c.image ? <img alt="" src={c.image} /> : <Gift aria-hidden className={css.gift} />}
                  <strong>{c.prize}</strong>
                </>
              )}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

// A card's gold on black: a double frame with its corners cut in, a star in each corner and, on the back, a faceted
// star in the middle over the card's number. Drawn on a 500 x 700 card; the card is 5:7 at any size.
const notched = (i: number, r: number) =>
  `M${i + r},${i}H${500 - i - r}A${r},${r} 0 0 0 ${500 - i},${i + r}V${700 - i - r}A${r},${r} 0 0 0 ${500 - i - r},${700 - i}` +
  `H${i + r}A${r},${r} 0 0 0 ${i},${700 - i - r}V${i + r}A${r},${r} 0 0 0 ${i + r},${i}Z`;
const sparkle = (x: number, y: number, k: number) => `M${x},${y - k}Q${x},${y} ${x + k},${y}Q${x},${y} ${x},${y + k}Q${x},${y} ${x - k},${y}Q${x},${y} ${x},${y - k}Z`;
const STAR = "250,272 266,334 328,350 266,366 250,428 234,366 172,350 234,334";
const CORNERS = [[24, 24], [476, 24], [476, 676], [24, 676]];
function CardFrame({ no }: { no?: number }) {
  return (
    <svg aria-hidden className={css.art} preserveAspectRatio="none" viewBox="0 0 500 700">
      <defs>
        <linearGradient id="card-gold" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f6dc94" />
          <stop offset="0.45" stopColor="#b8893a" />
          <stop offset="0.7" stopColor="#e7c677" />
          <stop offset="1" stopColor="#9c7230" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#card-gold)">
        <path d={notched(24, 26)} strokeWidth="4" />
        <path d={notched(36, 22)} strokeWidth="2.5" />
        {no !== undefined && (
          <>
            <polygon points={STAR} strokeLinejoin="round" strokeWidth="4" />
            <path d="M250,272V428M172,350H328M234,334L266,366M266,334L234,366" strokeWidth="2.5" />
          </>
        )}
      </g>
      <g fill="url(#card-gold)">
        {CORNERS.map(([x, y]) => <path d={sparkle(x, y, 11)} key={`${x},${y}`} />)}
        {no !== undefined && <text fontSize="54" fontWeight="700" textAnchor="middle" x="250" y="600">{no}</text>}
      </g>
    </svg>
  );
}

/** Only for how the reels look; winners are drawn on the server. */
/** A person as a reel face: their LED name, or full name with the host's chosen line (D1051). */
const labelOf = (p: Person): Label => ({ name: p.label, detail: p.detail || undefined });

function shuffled<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// The string of bulbs round the middle of the cabinet's frame, about 17u apart. Every third one lights together,
// so they chase.
function buildBulbs(cabinet: HTMLElement, box: HTMLElement, u: number) {
  const [w, h, inset, gap] = [cabinet.clientWidth, cabinet.clientHeight, 7.5 * u, 17 * u];
  const nx = Math.round((w - 2 * inset) / gap);
  const ny = Math.round((h - 2 * inset) / gap);
  const [sx, sy] = [(w - 2 * inset) / nx, (h - 2 * inset) / ny];
  const points: [number, number][] = [];
  for (let i = 0; i < nx; i++) points.push([inset + i * sx, inset]);
  for (let i = 0; i < ny; i++) points.push([w - inset, inset + i * sy]);
  for (let i = 0; i < nx; i++) points.push([w - inset - i * sx, h - inset]);
  for (let i = 0; i < ny; i++) points.push([inset, h - inset - i * sy]);
  box.replaceChildren(...points.map(([x, y], i) => {
    const bulb = document.createElement("i");
    bulb.className = css.bulb;
    bulb.style.cssText = `left:${x}px;top:${y}px;--k:${i % 3}`;
    return bulb;
  }));
}
