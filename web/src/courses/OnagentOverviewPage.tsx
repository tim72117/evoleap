import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { coursePath, courseMapId, type Course } from "../content/catalog";
import { useCourseMap, type MapLesson } from "../content/courseMap";
import { ACCESS_LABEL } from "../content/levels";
import { topicPathOfCourse } from "../content/topics";
import { useT } from "../i18n/I18nProvider";
import {
  STYLISTS,
  STYLIST_COLORS,
  TIME_ROWS,
  WEEK,
  slotId,
} from "../live/actors/salon-agent/salon";
import { lazyPage } from "../site/lazyPage";
import { LockIcon } from "../site/LockIcon";
import { safeDecodeURIComponent } from "../site/safeDecode";
import { SiteLayout } from "../site/SiteLayout";
import { CLOCK, Icon, LessonListStatus, PLAY } from "./LessonGroup";
import { lessonLink, overviewGroups, startLesson } from "./overviewModel";
import styles from "./OnagentOverview.module.css";

// 合作課程 evoleap × onagent 的總覽頁(只有 /courses/onagent 用;其他課是 CourseOverviewPage)。
// 課名、簡介、說明、單元與每一課照課程地圖 API;分工三格與每課的「做到什麼」是照兩課腳本寫的介面文字(i18n courses.onagent),
// 週曆示意用沙龍演員的同一份資料(salon.ts)。

const LivePlayer = lazyPage(() =>
  import("./LivePlayer").then((m) => m.LivePlayer),
);

const ARROW = "M5 12h14M13 6l6 6-6 6";
const CHECK = "M5 12.5l4.5 4.5L19 7.5";

/** onagent 的圓環標誌(照 onagent 官網 apps/landing/index.html 的 SVG),放在它官網的深色底上 */
const OnagentMark = () => (
  <span className={styles.ring} aria-hidden="true">
    <svg viewBox="0 0 100 100">
      <defs>
        <linearGradient id="onagent-ring" gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="90" y2="90">
          <stop offset="0" stopColor="#c9a24b" />
          <stop offset="1" stopColor="#e0c98a" />
        </linearGradient>
      </defs>
      <path fill="url(#onagent-ring)" fillRule="evenodd" d="M 10 50 a 40 40 0 1 0 80 0 a 40 40 0 1 0 -80 0 Z M 27 46 a 27 27 0 1 0 54 0 a 27 27 0 1 0 -54 0 Z" />
    </svg>
  </span>
);

/** 示意畫面裡週曆顯示的日子(週二到週六)與這段對話訂到的那一格 */
const DAYS = WEEK.slice(1, 6);
const BOOKED = slotId("2026-09-16", "11am");

function SalonMock() {
  const m = useT().courses.onagent;
  return (
    <div className={styles.mock} role="img" aria-label={m.mockLabel}>
      <div className={styles.calendar} aria-hidden="true">
        <div className={styles.calHead}>
          <b>{m.mockCalendar}</b>
          <span className={styles.sim}>{m.mockSim}</span>
        </div>
        <div className={styles.week}>
          <span />
          {DAYS.map((d) => (
            <span className={styles.day} key={d.isoDate}>
              <small>{d.day}</small>
              <b>{d.date}</b>
            </span>
          ))}
          {TIME_ROWS.map((time) => [
            <span className={styles.timeLabel} key={time}>{time}</span>,
            ...DAYS.map((d) => {
              const cell = d.byTime[time];
              const id = slotId(d.isoDate, time);
              const mine = id === BOOKED;
              return (
                <span className={mine ? `${styles.cell} ${styles.cellMine}` : styles.cell} key={id}>
                  {cell && (
                    <span
                      className={cell.booked || mine ? styles.slot : `${styles.slot} ${styles.slotFree}`}
                      style={{ "--who": STYLIST_COLORS[cell.stylist] } as React.CSSProperties}
                    >
                      {cell.stylist[0]}
                      {mine && (
                        <span className={styles.stamp}>
                          <Icon d={CHECK} size={12} />
                        </span>
                      )}
                    </span>
                  )}
                </span>
              );
            }),
          ])}
        </div>
        <div className={styles.legend}>
          {STYLISTS.map((n) => (
            <span key={n}>
              <i style={{ background: STYLIST_COLORS[n] }} />
              {n}
            </span>
          ))}
        </div>
      </div>
      <div className={styles.phone} aria-hidden="true">
        <div className={styles.phoneHead}>
          <OnagentMark />
          <b>{m.mockChat}</b>
        </div>
        <p className={styles.fromUser}>{m.mockAsk}</p>
        <p className={styles.fromAi}>{m.mockOpen}</p>
        <p className={styles.fromUser}>{m.mockBook}</p>
        <p className={styles.fromAi}>{m.mockDone}</p>
        <div className={styles.powered}>Powered by onagent</div>
      </div>
    </div>
  );
}

function LessonStep({ lesson, to, guest }: { lesson: MapLesson; to: string | null; guest: boolean }) {
  const t = useT();
  const c = t.courses;
  const m = c.onagent;
  const ready = lesson.status === "open";
  const draft = lesson.status === "draft";
  const points = Object.hasOwn(m.points, lesson.id) ? m.points[lesson.id] : [];
  const body = (
    <>
      <span className={styles.stepHead}>
        {draft && <span className={styles.status}>{t.home.map.draft}</span>}
        {!ready && !draft && <span className={styles.status}>{c.planned}</span>}
        {guest && ready && (lesson.access === "free" ? <span className={styles.badge}>{c.overview.freePreview}</span> : <LockIcon label={c.overview.signInToLearn} />)}
        {(ready || draft) && lesson.script && <span className={styles.badge}>{c.overview.interactive}</span>}
        {!!lesson.minutes && (
          <span className={styles.badge}>
            <Icon d={CLOCK} size={14} />
            {c.minutes(lesson.minutes)}
          </span>
        )}
      </span>
      <span className={styles.stepTitle}>{lesson.title}</span>
      {lesson.summary && <span className={styles.stepSummary}>{lesson.summary}</span>}
      {points.length > 0 && (
        <span className={styles.points}>
          {points.map((p) => (
            <span key={p}>
              <Icon d={CHECK} size={16} />
              {p}
            </span>
          ))}
        </span>
      )}
      {to && (
        <span className={styles.stepGo}>
          {m.open}
          <Icon d={ARROW} size={18} />
        </span>
      )}
    </>
  );
  return (
    <li className={styles.step}>
      <span className={styles.node}>{lesson.id}</span>
      {to ? (
        <Link className={styles.stepCard} to={to}>{body}</Link>
      ) : (
        <div className={styles.stepCard}>{body}</div>
      )}
    </li>
  );
}

export function OnagentOverviewPage({ course }: { course: Course }) {
  const t = useT();
  const c = t.courses;
  const m = c.onagent;
  const mapState = useCourseMap(courseMapId(course));
  const map = mapState.status === "ready" ? mapState.map : undefined;
  const ready = !!map;
  const guest = useAuth().status === "guest";
  const hash = useLocation().hash;
  useEffect(() => {
    if (!ready || !hash) return;
    document
      .getElementById(safeDecodeURIComponent(hash.slice(1)))
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [ready, hash]);

  const groups = map ? overviewGroups(map) : [];
  const lessons = groups.flatMap((g) => g.lessons);
  // 主按鈕:開放的課照共用規則;還沒有開放的課時(草稿)接第一個連得過去的課
  const start = startLesson(course.slug, groups, guest) ?? lessons.find((l) => lessonLink(course.slug, l));
  const startTo = start && lessonLink(course.slug, start);
  const title = map?.title ?? "";
  // 課名分成「題目」與「× 合作對象」兩段,換行只發生在兩段之間(窄到放不下才在段內換)
  const [titleMain, titlePartner] = title.split(" × ");
  const topicName = map?.topic ?? "";
  const access = map ? ACCESS_LABEL[map.access] : null;

  return (
    <SiteLayout title={map ? map.seoTitle || map.title : null}>
      <div className={styles.page}>
        {/* 讀取中、讀不到時只留課程地圖的佔位卡 */}
        {map && (
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <div className={styles.intro}>
              <nav className={styles.crumb} aria-label={c.breadcrumb}>
                {topicName && <Link to={`${topicPathOfCourse(coursePath(course))}#map`}>{topicName}</Link>}
                {topicName && title && <span aria-hidden="true">/</span>}
                <span>{title}</span>
              </nav>
              <p className={styles.lockup}>
                <img className={styles.logoLight} src="/brand/evoleap-logo.svg" alt="evoleap" width="83" height="24" />
                <img className={styles.logoDark} src="/brand/evoleap-logo-dark.svg" alt="evoleap" width="83" height="24" />
                <span className={styles.times} aria-hidden="true">×</span>
                <span className={styles.partnerName}>
                  <OnagentMark />
                  onagent
                </span>
                <span className={styles.partnerTag}>{m.partner}</span>
              </p>
              {title && (
                <h1>
                  <span>{titleMain}</span>
                  {titlePartner && (
                    <>
                      {" "}
                      <span>× {titlePartner}</span>
                    </>
                  )}
                </h1>
              )}
              {map.summary && <p className={styles.lead}>{map.summary}</p>}
              <p className={styles.meta}>
                {access && <span>{c.accessName(access)}</span>}
                <span>{c.lessonCount(lessons.length)}</span>
              </p>
              <div className={styles.actions}>
                {startTo && (
                  <Link className={styles.primary} to={startTo}>
                    <Icon d={PLAY} size={18} />
                    {m.firstLesson}
                  </Link>
                )}
                <a className={styles.secondary} href="#map">{m.seeMap}</a>
              </div>
            </div>
            {/* 資料庫設了課程簡介影片就放影片,沒有才放示意畫面 */}
            {map.introScript ? (
              <div className={styles.introPlayer} role="group" aria-label={c.overview.intro}>
                <LivePlayer script={map.introScript} title={c.overview.intro} onTime={() => {}} saveProgress={false} />
              </div>
            ) : (
              <SalonMock />
            )}
          </div>
        </section>
        )}

        <section className={styles.block} id="map" aria-labelledby="course-content">
          <header className={styles.blockHead}>
            <h2 id="course-content">{c.courseMap}</h2>
            <p>{m.mapLead}</p>
          </header>
          {map ? (
            groups.map((g) => (
              <div className={styles.unit} id={g.anchor} key={g.id}>
                <h3>
                  {g.title}
                  {g.subtitle && <small>{g.subtitle}</small>}
                </h3>
                <ol className={styles.path}>
                  {g.lessons.map((l) => (
                    <LessonStep key={l.id} lesson={l} to={lessonLink(course.slug, l)} guest={guest} />
                  ))}
                </ol>
              </div>
            ))
          ) : (
            <LessonListStatus state={mapState.status as "loading" | "error"} />
          )}
        </section>

        {map && (
        <section className={styles.block} aria-labelledby="course-roles">
          <header className={styles.blockHead}>
            <h2 id="course-roles">{m.rolesTitle}</h2>
            <p>{m.rolesLead}</p>
          </header>
          <ol className={styles.roles}>
            {m.roles.map((r) => (
              <li key={r.title}>
                <span className={styles.who}>{r.who}</span>
                <b>{r.title}</b>
                <p>{r.text}</p>
                <code>{r.code}</code>
              </li>
            ))}
          </ol>
        </section>
        )}

        {map?.about && map.about.length > 0 && (
          <section className={styles.block} aria-labelledby="course-about">
            <header className={styles.blockHead}>
              <h2 id="course-about">{c.overview.about}</h2>
            </header>
            <div className={styles.about}>
              {map.about.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </section>
        )}
      </div>
    </SiteLayout>
  );
}
