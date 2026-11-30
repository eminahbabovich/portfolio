// Home page behaviour as one module, next to site.ts (see the note there on chained requests).
import { initGitGraph } from "../components/home/git-graph";
import { initHeroHead } from "../components/home/hero-head";
import { initLately } from "../components/home/lately";

initGitGraph();
initHeroHead();
initLately();
