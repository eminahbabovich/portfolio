// The behaviour every page needs, as one module. Separate component scripts that share
// imports (toast, event names) became six chained requests that pushed back the font and LCP.
import { initGithubCard } from "../components/bento/github-card";
import { initPaletteTrigger } from "../components/palette/trigger";
import { initTerminalTrigger } from "../components/terminal/trigger";
import { initCopyEmail } from "../components/ui/copy-email";

initCopyEmail();
initGithubCard();
initPaletteTrigger();
initTerminalTrigger();
