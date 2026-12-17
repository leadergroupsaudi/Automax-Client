import type { ElementType } from "react";
import {
  BookOpen,
  Briefcase,
  Calendar,
  Cloud,
  Code,
  Database,
  ExternalLink,
  FileText,
  Globe,
  Headphones,
  Link,
  Mail,
  MessageSquare,
  Phone,
  Server,
  Settings,
  ShoppingCart,
  Users,
  Video,
} from "lucide-react";

// Icons an admin can pick for an application link. Named imports keep
// lucide-react tree-shakable; `import * as` would bundle every icon (~1 MB).
export const APPLICATION_LINK_ICONS: Record<string, ElementType> = {
  ExternalLink,
  Link,
  Globe,
  Mail,
  Phone,
  Calendar,
  FileText,
  Settings,
  Users,
  Briefcase,
  Database,
  Server,
  Cloud,
  Code,
  BookOpen,
  MessageSquare,
  Video,
  Headphones,
  ShoppingCart,
};

export const AVAILABLE_ICONS = Object.keys(APPLICATION_LINK_ICONS);

export const getApplicationLinkIcon = (iconName: string): ElementType =>
  APPLICATION_LINK_ICONS[iconName] ?? ExternalLink;
