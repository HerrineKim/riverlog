interface NavItem {
  href: string;
  label: string;
  /** Path prefix the item covers, when it is wider than `href`. */
  section?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/knowledge/dictionary", label: "Knowledge", section: "/knowledge" },
  { href: "/books", label: "Books" },
  { href: "/portfolio", label: "Portfolio" },
];

const isInSection = (section: string, pathname: string) =>
  section === "/" ? pathname === "/" : pathname === section || pathname.startsWith(`${section}/`);

/** The menu item to mark as current on `pathname`. */
export const currentNavItem = (pathname: string) => NAV_ITEMS.find((item) => isInSection(item.section ?? item.href, pathname));
