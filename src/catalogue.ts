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
      { slug: "field", title: "Field", parts: ["Field"], use: "When the person has to type something." },
      { slug: "select", title: "Select", parts: ["Select"], use: "To choose one of a fixed set of values." },
      { slug: "check", title: "Check", parts: ["Check"], use: "For something that is either on or off." },
      { slug: "hold", title: "Hold", parts: ["Hold"], use: "For a button that must not be pressed by accident." },
      { slug: "confirm", title: "Confirm", parts: ["Confirm"], use: "To delete what cannot be restored." },
    ],
  },
  {
    name: "Menus and dialogs",
    entries: [
      { slug: "menu", title: "Menu", parts: ["Menu"], use: "For a few things to do, under one button." },
      {
        slug: "tooltip",
        title: "Tooltip",
        parts: ["Tooltip"],
        use: "For a few extra words that nobody needs to finish.",
      },
      { slug: "dialog", title: "Dialog", parts: ["Dialog"], use: "For a question or a short form over the page." },
    ],
  },
  {
    name: "Lists",
    entries: [
      { slug: "list", title: "List", parts: ["List"], use: "For rows of like things that the person works through." },
      { slug: "band", title: "Band", parts: ["Band"], use: "For a long list that scrolls within its own height." },
      { slug: "tabs", title: "Tabs", parts: ["Tabs"], use: "For parts of one page, shown one at a time." },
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
      { slug: "skeleton", title: "Skeleton", parts: ["Skeleton"], use: "While rows are being fetched." },
    ],
  },
  {
    name: "Numbers and movement",
    entries: [
      { slug: "rolling", title: "Rolling", parts: ["Rolling"], use: "For a number that changes while it is watched." },
      { slug: "count", title: "Count", parts: ["Count"], use: "To say how many there are of something." },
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
    ],
  },
];

export const entries: readonly Entry[] = groups.flatMap((group) => group.entries);

/** Exports of petal/ui that show nothing, so they have no page of their own. */
export const helpers: readonly string[] = ["followLight", "shine", "move", "morph", "still", "place"];
