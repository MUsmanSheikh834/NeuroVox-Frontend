import dashboard from "./dashboard";
import layout from "./layout";
import pages from "./pages";
import error from "./error";
import common from "./common";
import metadata from "./metadata";
import navigation from "./navigation";
import auth from "./auth";

const messages = {
  auth,
  dashboard,
  layout,
  pages,
  error,
  common,
  metadata,
  navigation,
} as const;

export default messages;
export type Messages = typeof messages;
