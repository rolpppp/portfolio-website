// Bundles the same components into one static page, for hosts that need relative paths.
import { createRoot } from "react-dom/client";
import Page from "../src/app/page";
createRoot(document.getElementById("root")!).render(<Page />);
