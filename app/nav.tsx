"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GROUPS, groupName } from "./finance/groups";
import { useSheet } from "./finance/store";

export function Nav() {
  const pathname = usePathname();
  const sheet = useSheet();
  const links = [
    { href: "/", label: "Vue d’ensemble" },
    ...GROUPS.map(({ id, name }) => ({
      href: `/${id}`,
      label: sheet ? groupName(sheet, id) : name,
    })),
    { href: "/revenu", label: "Revenus" },
  ];

  return (
    <nav className="view-tabs" aria-label="Pages">
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className="view-tab"
          aria-current={pathname === href ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
