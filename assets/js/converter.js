const clock = document.getElementById("utcClock");
const date = document.getElementById("utcDate");
const iso = document.getElementById("utcIso");

function updateUtcClock() {
  const now = new Date();
  if (clock) {
    clock.textContent = new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
    }).format(now);
  }
  if (date) {
    date.textContent = new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC", weekday: "long", day: "2-digit", month: "long", year: "numeric"
    }).format(now);
  }
  if (iso) {
    iso.textContent = `${now.toISOString().slice(0, 10)} / ${now.toISOString().slice(11, 19)} Z`;
  }
}

updateUtcClock();
setInterval(updateUtcClock, 1000);
