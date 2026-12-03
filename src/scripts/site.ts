// The behaviour every page needs, as one module. Separate component scripts that share
// imports (toast, event names) became six chained requests that pushed back the font and LCP.
import { initChatTrigger } from "../components/chat/trigger";
import { initContactForm } from "../components/contact/contact-form";
import { initPaletteTrigger } from "../components/palette/trigger";
import { initTerminalTrigger } from "../components/terminal/trigger";
import { initCopyEmail } from "../components/ui/copy-email";
import { initFocusClearance } from "../components/ui/focus-clearance";
import { initThemeToggle } from "../components/ui/theme-toggle";

initCopyEmail();
initContactForm();
initChatTrigger();
initPaletteTrigger();
initTerminalTrigger();
initThemeToggle();
initFocusClearance();
