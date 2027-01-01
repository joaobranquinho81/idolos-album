// ---- The phone's Back button ----
// While a window or the swap mode is open there is one extra step in the history. Back takes that step and closes
// what is open; closing with a button takes the step away, so Back is never pressed in vain. The card's window has its own step.
(() => {
  const MARK = "idolosWindow", marked = () => !!history.state?.[MARK];
  const top = () => [...document.querySelectorAll("dialog[open]")].at(-1) || null, something = () => !!top() || SWAP;
  let waiting = 0;
  function stepBack() {
    backOnItsWay = new Promise((done) => { const end = () => { backOnItsWay = null; done(); }; addEventListener("popstate", end, { once: true }); setTimeout(end, 400); });
    history.back();
  }
  function settle() {
    clearTimeout(waiting);
    waiting = setTimeout(() => {                                     // one window that opens another counts as one change
      if (pageLeaving || backOnItsWay || !$("viewer").hidden) return;   // settled again when the card closes
      if (something() && !marked()) history.pushState({ [MARK]: 1 }, "");
      else if (!something() && marked()) stepBack();
    }, 0);
  }
  addEventListener("popstate", () => {
    if (!backOnItsWay && !marked() && $("viewer").hidden) {            // our own step closes nothing
       const d = top(); if (d) d.close(); else if (SWAP) swapMode(false);
    }
    settle();
  });
  const watch = new MutationObserver(settle);
  for (const d of document.querySelectorAll("dialog")) watch.observe(d, { attributes: true, attributeFilter: ["open"] });
  for (const id of ["swapmode", "viewer"]) watch.observe($(id), { attributes: true, attributeFilter: ["hidden"] });
  settle();                                                           // a reload with a window open leaves no step behind
})();
