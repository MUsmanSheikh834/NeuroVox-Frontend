import api from "./api";
import auth from "./auth";
import dashboard from "./dashboard";
import layout from "./layout";
import pages from "./pages";
import common from "./common";
import metadata from "./metadata";
import navigation from "./navigation";

const messages = {
  api,
  auth,
  dashboard,
  layout,
  pages,
  common,
  metadata,
  navigation,
} as const;

export default messages;
export type Messages = typeof messages;
