/**
 * Single import site for every icon the app uses.
 *
 * The point is not to rename anything — icons keep their lucide names, so a
 * search for `ChevronDown` finds every use and the lucide docs apply directly.
 * The point is that one file lists the icon surface, which makes it obvious
 * what is in play and keeps `lucide-react` out of 40 import statements.
 *
 * Need one that isn't here? Add it to this list.
 */
export {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  Calendar,
  Check,
  CheckIcon,
  ChevronDown,
  ChevronDownIcon,
  ChevronLeft,
  ChevronLeftIcon,
  ChevronRight,
  ChevronRightIcon,
  ChevronUp,
  ChevronUpIcon,
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Download,
  Edit,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Github,
  Globe,
  GripVertical,
  Home,
  Linkedin,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Minus,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeftIcon,
  Plus,
  RefreshCw,
  Search,
  SearchIcon,
  Settings,
  Shield,
  Sun,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  User,
  UserCheck,
  Users,
  Waves,
  X,
  XCircle,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

/** Sizes used with the `size` prop. Tailwind classes are preferred; this is for
 * the rare case where a numeric size is required. */
export const ICON_SIZES = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
} as const;
