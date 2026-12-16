import type { Messages } from '../zh'

/** 課程資料裡的中文標籤 → 英文;對照表沒有的照原文 */
const LEVELS: Record<string, string> = {
  起步: 'Starter',
  零基礎: 'Beginner',
  基礎: 'Foundations',
  中階: 'Intermediate',
  進階: 'Advanced',
  'AI 互動軟體 中階': 'Intermediate',
  'AI 互動軟體 進階': 'Advanced',
}
const ACCESS: Record<string, string> = { 免費: 'Free' }
const LESSON_NAMES: Record<string, string> = { 序章: 'Prologue' }

const duration = (total: number): string => {
  if (total < 60) return `${total} min`
  const m = total % 60
  return `${Math.floor(total / 60)} hr${m ? ` ${m} min` : ''}`
}

export const courses: Messages['courses'] = {
  levelName: (level) => LEVELS[level] ?? level,
  accessName: (label) => ACCESS[label] ?? label,
  lessonN: (n) => `Lesson ${n}`,
  lessonName: (label) => LESSON_NAMES[label] ?? label,
  chapterName: (label) =>
    String(label) === '期末專案'
      ? 'Final project'
      : String(label)
          .replace(/^單元 /, 'Unit ')
          .replace(/^主題 /, 'Topic '),
  lessonLength: (raw, minutes) => (minutes ? `About ${duration(Number(minutes))}` : raw),
  aboutMinutes: (total) => `About ${total} min`,
  aboutHours: (hours, minutes) => `About ${hours} hr${minutes ? ` ${minutes} min` : ''}`,
  lessonCount: (n) => `${n} ${Number(n) === 1 ? 'lesson' : 'lessons'}`,
  minutes: (n) => `${n} min`,
  views: (n) => `${n.toLocaleString('en')} ${Number(n) === 1 ? 'view' : 'views'}`,
  progressLoadFailed: "Couldn't load your learning progress",

  breadcrumb: 'Breadcrumb',
  courseMap: 'Course map',
  planned: 'Coming soon',
  prevLesson: 'Previous lesson',
  nextLesson: 'Next lesson',
  nextChapter: 'Next chapter',
  nextCourse: 'Next course',
  prevChapter: 'Previous chapter',
  backTo: 'Back to',
  courseOverview: 'Course overview',
  backToOverview: 'Back to course overview',

  list: {
    intro: 'All courses, grouped by topic. Courses marked “Coming soon” are still being planned, so their names and content may change.',
    topicsLabel: 'Course topics',
    hotTagsLabel: 'Popular tags',
    openN: (n) => `${n} ${Number(n) === 1 ? 'lesson' : 'lessons'} available`,
    draftN: (n) => `${n} ${Number(n) === 1 ? 'draft lesson' : 'draft lessons'}`,
    otherPlanned: 'More coming soon',
    seoTitle: 'All Courses: From Zero to Interactive AI Software',
    viewMap: 'View course map',
  },

  draftSwitch: {
    label: 'Script version',
    published: 'Published',
    draft: 'Draft',
    viewing: 'Viewing draft',
    onlyDraft: 'Not published yet, draft only',
    noDraft: 'No draft, showing the published version',
  },

  overview: {
    start: 'Start learning',
    content: 'Course content',
    intro: 'Course introduction',
    about: 'About this course',
    signInToLearn: 'Sign in to watch',
    hiddenUnit: 'Unlisted (admins only)',
    interactive: 'Interactive',
    mcp: 'MCP',
    listLoading: 'Loading course information…',
    listError: 'Course information could not be loaded. Please try again later.',
  },

  // ---------- 合作課程 onagent 的總覽頁 ----------
  onagent: {
    partner: 'Partner course',
    firstLesson: 'Start lesson one',
    seeMap: 'See the course map',
    mockLabel: 'Illustration: a customer asks in the support chat whether Amy is free on Wednesday, has the AI assistant book it, and that slot on the salon calendar is marked as booked',
    mockSim: 'Illustration',
    mockCalendar: 'Acme Salon Booking',
    mockChat: 'Support',
    mockAsk: 'Is Amy free on Wednesday?',
    mockOpen: 'Yes, 11am is open. Shall I book it?',
    mockBook: 'Book it',
    mockDone: 'Booked: Wed, 11am, Amy',
    rolesTitle: 'Who decides, who executes',
    rolesLead: 'One sentence from a customer, three roles behind it.',
    roles: [
      { who: 'Developer', title: 'Defines the tools', text: 'A name, a description and parameters say what each tool can do.', code: 'check_availability' },
      { who: 'AI model', title: 'Decides which to call', text: 'It reads what the customer wrote, picks a tool and fills in the parameters.', code: '{ stylist: "Amy" }' },
      { who: 'Your web page', title: 'Executes', text: 'A front-end handler looks up data, updates the calendar and returns the result to the model.', code: 'defineTool' },
    ],
    mapLead: 'See the finished product first, then look behind the scenes.',
    points: {
      '1.1': ['Watch a customer check openings and book by typing', 'Be the customer yourself and watch the calendar change'],
      '1.2': ['Look behind the scenes at each tool call and its result', 'Meet the tool definition, the front-end handler and the onagent steps', 'Two questions on who decides and who executes'],
    } as Record<string, string[]>,
    open: 'Open lesson',
  },

  plannedPages: {
    chapterGoal: 'Goal of this chapter',
    unitSummary: (course, unit) => `One of the planned topics of ${course}: ${unit}. Details are still being planned.`,
    afterDone: (result) => `When you're done: ${result}`,
    comingSoon: "The videos and steps for this chapter are in the works. They'll appear here once they're ready.",
    pager: 'Previous and next chapter',
  },

  aiAgent: {
    outcomesEyebrow: 'Outcomes',
    outcomesTitle: "What you'll learn",
    outcomesLead: "By the end of this course, you'll be able to:",
    audienceEyebrow: 'Who it’s for',
    audienceTitle: 'Is this course for you?',
    fit: 'Good fit',
    notFit: 'Not the best fit',
    prerequisites: 'What you should already know',
    unitsEyebrow: 'Units',
    unitsTitle: 'From your first tool to a full app that’s live',
    unitsLead: 'Each unit has a clear learning goal and hands-on practice. Unit content is still being planned and updated.',
    concepts: 'Concepts',
    practice: 'Practice',
    teachingEyebrow: 'How we teach',
    teachingTitle: 'Video plus practice, one idea at a time',
    teachingLead: 'Clip length, scripts, and recording follow production principles drawn from research on online course design.',
  },

  lesson: {
    prompt: 'Prompt',
    nowPlaying: 'Playing',
    playFromStep: 'Play from this step',
    stepInVideo: (n) => `This step is shown in video ${n}`,
    videoN: (n) => `Video ${n}`,
    noPrompt: 'This step happens in the app itself, so no prompt is needed.',
    expected: 'You should see',
    note: 'Note',
    nextStep: 'Next step',
    prevStep: 'Previous step',
    nextStepKey: 'Next step (→)',
    prevStepKey: 'Previous step (←)',
    guestHint: " and we'll remember where you left off so you can pick up from there next time. Progress isn't saved when you're signed out.",
    videos: 'Videos in this lesson',
    followSteps: 'Follow the steps',
    totalSteps: (n) => `${n} ${Number(n) === 1 ? 'step' : 'steps'}`,
    stepN: (n) => `Step ${n}`,
    ofSteps: (n) => `${n}`,
    goal: 'Goal',
    railFoot: 'Each step opens as the video reaches it. You can also open any step yourself.',
    wrapUpLink: 'Checklist ↓',
    lessonGoal: 'Goal of this lesson',
    wrapUp: 'Checklist',
    deliverable: "What you'll have at the end",
    materials: 'What you need',
    tryYourOwn: 'Try it with your own idea',
    pager: 'Previous and next lesson',
    finishCourse: 'Course complete',
    backToMap: 'Back to the course map',

    back: '← Course',
    backToCourseMap: '← Course map',
    prev: (label) => `← Previous: ${label}`,
    next: (label) => `Next: ${label} →`,
    nextChapter: (level) => `Next course: ${level} →`,
    courseMapNext: 'Course map →',
    resumeAfterSignIn: "Sign in and we'll remember where you left off, so you can pick up from there next time.",
    loginNote: 'You can preview the first five lessons right away. Sign in to watch the rest; we’ll also save your progress.',
    kidsLoginNote: 'You can preview the first five lessons right away. Sign in to take the rest; we’ll also save how far your child has gotten.',
    draft: (title) => `${title} (draft)`,
    docTitle: (title, course) => `${title} | ${course}`,
  },

  gate: {
    checkFailed: "We couldn't confirm whether you're signed in. Please refresh and try again.",
    reload: 'Refresh',
    signInOrUp: 'Sign in or sign up',
    note: 'You can preview the first five lessons right away. Other lessons are free once you sign in. Signing in also saves your progress.',
  },

  mock: {
    label: (title) => `Outline preview: ${title}`,
    badge: 'Outline preview · ',
    badgePlanned: 'Video coming soon',
    pressPlay: 'Press play to preview the outline',
    opening: 'Intro: goal → steps',
  },

  live: {
    cannotPlay: "Can't play this video: ",
    practice: {
      open: 'Try it yourself',
      title: 'Practice: Claude Code',
      note: "This is a simulation; it never touches your files. Click the labeled buttons below to practice, and press Reset to start over.",
      reset: 'Reset',
      close: 'Close',
      moreTitle: 'Try this',
      createFile: 'Ask the AI to create hello.txt',
      createFileUser: 'Create hello.txt with the text "Hello"',
      createFileQ: 'Create this file?',
      allowed: 'Done, hello.txt is created.',
      denied: "OK, I won't create this file.",
      replyToTyped: "This is a practice screen, so nothing really runs. Try the buttons above, or ask the AI to create hello.txt.",
      modes: { auto: 'Auto-approve', ask: 'Ask before acting', plan: 'Plan first', accept: 'Auto-accept edits' },
      mode: 'Permission mode: {mode}',
      send: 'Send',
      error: "Can't do that right now: ",
    },
  },
}
