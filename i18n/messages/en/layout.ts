const layout = {
  a11y: {
    skipToContent: "Skip to main content",
    mainNav: "Main navigation",
    sidebarNav: "Sidebar navigation",
  },

  // Header component
  header: {
    logoText: "Next Boiler",
    toggleSidebarLabel: "Toggle sidebar",
    toggleMobileNavLabel: "Toggle mobile navigation",
    searchPlaceholder: "Search…",
    searchLabel: "Search",
  },

  sidebar: {
    navigationLabel: "Next Boiler",
    collapseLabel: "Collapse sidebar",
    expandLabel: "Expand sidebar",
    logout: "Logout",
    loggingOut: "Logging out...",
    layoutSettings: "Layout Settings",
    sidebarVariant: "Sidebar Variant",
    sidebarWidth: "Sidebar Width",
    sidebarWidthValue: "64px",
    headerTitle: "Next Boiler",
    headerLogoAlt: "App Logo",
    footerSettings: "Layout Settings",
    footerVariant: "Variant",
    footerWidth: "Width",
    collapsedFooter: "Sidebar collapsed",
  },

  // Footer component
  footer: {
    copyright: "All rights reserved.",
    privacyPolicy: "Privacy Policy",
    termsOfService: "Terms of Service",
    contact: "Contact",

    companyName: "Next Boiler",
    companyDescription:
      "We are a modern SaaS platform empowering businesses to work smarter, faster, and better with technology.",

    allRightsReserved: "All rights reserved.",
    quickLinksTitle: "Quick Links",
    resourcesTitle: "Resources",
    servicesTitle: "Services",
    companyTitle: "Company",

    aboutUsTitle: "About Us",
    documentation: "Documentation",
    support: "Support",
    changelog: "Changelog",

    githubLabel: "GitHub",
    emailLabel: "Email",
    githubAriaLabel: "Visit our GitHub profile",
    linkedinLabel: "LinkedIn",
    linkedinAriaLabel: "Visit our LinkedIn profile",
    instagramLabel: "Instagram",
    instagramAriaLabel: "Visit our Instagram profile",
    twitterLabel: "Twitter",
    twitterAriaLabel: "Visit our Twitter profile",

    stayConnectedTitle: "Stay Connected",

    webDesign: "Web Design",
    uiUxDesign: "UI/UX Design",
    webDevelopment: "Web Development",
    seo: "SEO Services",

    aboutUs: "About Us",
    careers: "Careers",
    portfolio: "Portfolio",
    blog: "Blog",

    address: "Enter your business address here",
    phone: "Phone number",
    email: "Email address",

    newsletterTitle: "Email Subscription",
    newsletterPlaceholder: "Enter your email...",
    subscribeButton: "Subscribe",

    home: "Home",
    about: "About",
    services: "Services",
    contactUs: "Contact",
  },

  // Theme toggle component
  theme: {
    toggleLabel: "Toggle theme",
    lightMode: "Light mode",
    darkMode: "Dark mode",
    oceanMode: "Ocean mode",
    systemMode: "System mode",
  },

  // User profile component
  profile: {
    profileLabel: "User profile",
    accountSettings: "Account Settings",
    preferences: "Preferences",
    profile: "Profile",
    settings: "Settings",
    help: "Help & Support",
    logout: "Logout",
    loggingOut: "Logging out...",
    logoutConfirm: "Are you sure you want to logout?",
    cancel: "Cancel",
    confirm: "Confirm",
    clickForOptions: "Click for options",
  },

  // Authentication section
  auth: {
    authSection: "Authentication",
    notLoggedIn: "Not logged in",
    loginRequired: "Please login to continue",
    guestUser: "Guest User",
  },

  // Mobile menu component
  mobileMenu: {
    closeLabel: "Close menu",
    navigation: "Navigation",
    settings: "Settings",
  },
} as const;

export default layout;
export type LayoutMessages = typeof layout;
