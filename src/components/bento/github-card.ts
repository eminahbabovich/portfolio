/** Loads the GitHub card's data and renderer once the card is close to the viewport. */
export function initGithubCard(): void {
  const root = document.querySelector<HTMLElement>("[data-github]");
  if (!root) return;
  const load = () => {
    void import("./github-render").then((module) =>
      module.renderGithubCard(root),
    );
  };
  if (!("IntersectionObserver" in window)) {
    load();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      load();
    },
    { rootMargin: "200px" },
  );
  observer.observe(root);
}
