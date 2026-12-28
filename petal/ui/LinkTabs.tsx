import { Link } from "./Link";
import { useTabMark } from "./useTabMark";
import "./lists.css";

interface Props {
  /** Names the navigation, for screen readers. */
  label: string;
  tabs: readonly { href: string; name: string; current?: boolean }[];
  /** The product's router (see Link). Without one, addresses are loaded. */
  go?: (to: string) => void;
}

const load = (to: string): void => location.assign(to);

/** Views with addresses of their own, as links that look like Tabs. For parts of one page use Tabs. */
export function LinkTabs({ label, tabs, go = load }: Props) {
  const { strip, mark } = useTabMark<HTMLElement>(tabs.map((tab) => tab.href).join(" "));
  return (
    <nav ref={strip} className="tabs" aria-label={label}>
      <span ref={mark} className="tab-mark" aria-hidden="true" />
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          go={go}
          data-key={tab.href}
          aria-current={tab.current ? "page" : undefined}
        >
          {tab.name}
        </Link>
      ))}
    </nav>
  );
}
