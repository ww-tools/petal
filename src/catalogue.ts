/* What the catalogue lists. Plain data, so that a test can hold it against petal/ui without a page. */

export interface Entry {
  /** The page is at /parts/<slug>. */
  slug: string;
  title: string;
  /** What this page shows, by the names petal/index exports. */
  parts: readonly string[];
  /** One line on when to use it. */
  use: string;
}

export const groups: readonly { name: string; entries: readonly Entry[] }[] = [
  {
    name: "Buttons and fields",
    entries: [
      {
        slug: "button",
        title: "Button",
        parts: ["Button", "useSaved"],
        use: "To do one thing the moment it is pressed.",
      },
      {
        slug: "choices",
        title: "Choices",
        parts: ["Choices"],
        use: "To answer a question, where each answer needs a word on what it does.",
      },
      { slug: "field", title: "Field", parts: ["Field"], use: "When the person has to type something." },
      {
        slug: "editable-text",
        title: "EditableText",
        parts: ["EditableText"],
        use: "For words that are changed where they stand.",
      },
      {
        slug: "writing-box",
        title: "WritingBox",
        parts: ["WritingBox", "useDraft"],
        use: "For a message or note that may come with files.",
      },
      {
        slug: "date-field",
        title: "DateField",
        parts: ["DateField"],
        use: "For a date that is saved as it changes.",
      },
      { slug: "form", title: "Form", parts: ["Form"], use: "For several fields that are sent together." },
      { slug: "labeled", title: "Labeled", parts: ["Labeled"], use: "For a small name over any control." },
      { slug: "radios", title: "Radios", parts: ["Radios"], use: "To choose one of a few values, all in sight." },
      { slug: "select", title: "Select", parts: ["Select"], use: "To choose one of a fixed set of values." },
      {
        slug: "slider",
        title: "Slider",
        parts: ["Slider"],
        use: "To move through a range, such as the moves of a game.",
      },
      { slug: "check", title: "Check", parts: ["Check"], use: "For something that is either on or off." },
      { slug: "switch", title: "Switch", parts: ["Switch"], use: "For a setting that takes effect at once." },
      { slug: "hold", title: "Hold", parts: ["Hold"], use: "For a button that must not be pressed by accident." },
      {
        slug: "confirm",
        title: "Confirm",
        parts: ["Confirm"],
        use: "To delete, or say another yes, that cannot be restored.",
      },
    ],
  },
  {
    name: "Menus and dialogs",
    entries: [
      { slug: "menu", title: "Menu", parts: ["Menu"], use: "For a few things to do, under one button or at a card." },
      {
        slug: "tooltip",
        title: "Tooltip",
        parts: ["Tooltip"],
        use: "For a few extra words that nobody needs to finish.",
      },
      { slug: "dialog", title: "Dialog", parts: ["Dialog"], use: "For a question or a short form over the page." },
      { slug: "help", title: "Help", parts: ["Help"], use: "For an explanation that only some people need." },
      { slug: "tips", title: "Tips", parts: ["Tips"], use: "For the values of a chart, under the pointer." },
      {
        slug: "link",
        title: "Link",
        parts: ["Link"],
        use: "For an address inside the product, followed without loading the page.",
      },
    ],
  },
  {
    name: "Lists",
    entries: [
      { slug: "list", title: "List", parts: ["List"], use: "For rows of like things that the person works through." },
      {
        slug: "handle",
        title: "Handle",
        parts: ["Handle", "useReorder"],
        use: "For moving a row or card of the product's own to another place: by a menu or by dragging.",
      },
      { slug: "table", title: "Table", parts: ["Table"], use: "For things compared by column." },
      { slug: "fold", title: "Fold", parts: ["Fold"], use: "For a row that goes while its removal is saved." },
      { slug: "band", title: "Band", parts: ["Band"], use: "For a long list that scrolls within its own height." },
      {
        slug: "tabs",
        title: "Tabs",
        parts: ["Tabs", "LinkTabs"],
        use: "For parts of one page, shown one at a time, and for views with addresses of their own.",
      },
      {
        slug: "opening",
        title: "Opening",
        parts: ["Opening"],
        use: "For things with more to show than a row can hold.",
      },
      { slug: "carousel", title: "Carousel", parts: ["Carousel"], use: "For a few things to leaf through one by one." },
      { slug: "avatars", title: "Avatars", parts: ["Avatars"], use: "To show who is taking part, in little room." },
    ],
  },
  {
    name: "Messages",
    entries: [
      {
        slug: "toast",
        title: "Toast",
        parts: ["Toasts", "toast"],
        use: "To tell what just happened, without stopping anyone.",
      },
      {
        slug: "empty",
        title: "Empty",
        parts: ["Empty"],
        use: "Where there is nothing yet, to offer the way to fill it.",
      },
      { slug: "warning", title: "Warning", parts: ["Warning"], use: "When it worked, but for a detail to know." },
      { slug: "skeleton", title: "Skeleton", parts: ["Skeleton"], use: "While rows are being fetched." },
      {
        slug: "when",
        title: "When",
        parts: ["When"],
        use: "Around what is fetched, for its loading and error states.",
      },
      { slug: "working", title: "Working", parts: ["Working"], use: "While something long is running." },
    ],
  },
  {
    name: "Numbers and movement",
    entries: [
      { slug: "rolling", title: "Rolling", parts: ["Rolling"], use: "For a number that changes while it is watched." },
      { slug: "count", title: "Count", parts: ["Count"], use: "To say how many there are of something." },
      { slug: "meter", title: "Meter", parts: ["Meter"], use: "For a share that is a result, beside its number." },
      { slug: "reveal", title: "Reveal", parts: ["Reveal"], use: "For the result of a check that takes a moment." },
      {
        slug: "icon-swap",
        title: "IconSwap",
        parts: ["IconSwap"],
        use: "For one control with two states, such as play and pause.",
      },
    ],
  },
  {
    name: "Page",
    entries: [
      {
        slug: "top-bar",
        title: "TopBar",
        parts: ["TopBar"],
        use: "At the top of every page longer than the window, so that it stays in sight.",
      },
      {
        slug: "back-to-top",
        title: "BackToTop",
        parts: ["BackToTop"],
        use: "At the end of every page or box longer than itself, to get back up.",
      },
      {
        slug: "scroll-columns",
        title: "ScrollColumns",
        parts: ["ScrollColumns"],
        use: "For lists side by side, as on a board, each scrolling by itself.",
      },
      {
        slug: "look",
        title: "Look",
        parts: ["applyLook", "setLook", "useLook", "lookChoices"],
        use: "For the light, colors, font, text size and movement a person chooses.",
      },
      {
        slug: "page-head",
        title: "PageHead",
        parts: ["PageHead"],
        use: "At the top of every page, for its name and actions.",
      },
      {
        slug: "entrance",
        title: "Entrance",
        parts: ["Entrance"],
        use: "Around the content of a first view, seen once.",
      },
      {
        slug: "side-list",
        title: "SideList",
        parts: ["SideList"],
        use: "Beside every page of many, to find one and stay in place.",
      },
      {
        slug: "trail",
        title: "Trail",
        parts: ["Trail"],
        use: "In the top bar, to say where one is and step to the next.",
      },
      {
        slug: "contents",
        title: "Contents",
        parts: ["Contents"],
        use: "On a long page, to see which place is on screen and go to another.",
      },
      {
        slug: "snippet",
        title: "Snippet",
        parts: ["Snippet"],
        use: "For a short piece of code that someone will copy.",
      },
    ],
  },
];

export const entries: readonly Entry[] = groups.flatMap((group) => group.entries);

/** Exports of petal/ui that show nothing, so they have no page of their own. */
export const helpers: readonly string[] = [
  "followLight",
  "shine",
  "move",
  "morph",
  "still",
  "place",
  "copyText",
  "useMatches",
  "moved",
];
