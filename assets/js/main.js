const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
if (menuToggle && mainNav) {
  menuToggle.addEventListener("click", () => {
    const open = mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  mainNav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }));
}
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

function updateUtcHomeClock() {
  const clock = document.getElementById("utcHomeClock");
  const date = document.getElementById("utcHomeDate");
  if (!clock || !date) return;
  const now = new Date();
  clock.textContent = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).format(now);
  date.textContent = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", weekday: "long", day: "2-digit", month: "long", year: "numeric"
  }).format(now);
}
updateUtcHomeClock();
if (document.getElementById("utcHomeClock")) setInterval(updateUtcHomeClock, 1000);
