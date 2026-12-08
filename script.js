// Car Rental scripts: photo loading, car filter, price estimates, booking form

// Dates as YYYY-MM-DD in the visitor's own time zone
function dateText(d) {
  var m = String(d.getMonth() + 1).padStart(2, "0");
  var day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + day;
}

function addDays(n) {
  var d = new Date();
  d.setDate(d.getDate() + n);
  return dateText(d);
}

function daysBetween(a, b) {
  if (!a || !b) return 0;
  var diff = Math.round((new Date(b + "T00:00") - new Date(a + "T00:00")) / 86400000);
  return diff > 0 ? diff : 0;
}

function money(n) {
  return "Rs. " + n.toLocaleString("en-US");
}

function niceDate(s) {
  if (!s) return "Not set";
  return new Date(s + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

// Stop typed text from being read as HTML
function escapeText(text) {
  var div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

var today = dateText(new Date());

// Photos fade in once loaded, the grey shimmer shows until then
document.querySelectorAll(".photo img").forEach(function (img) {
  function done() { img.classList.add("loaded"); }
  if (img.complete) done();
  else {
    img.addEventListener("load", done);
    img.addEventListener("error", done);
  }
});

// Keep return date after pickup date
function linkDates(pickup, ret, onChange) {
  pickup.min = today;
  ret.min = addDays(1);
  pickup.addEventListener("change", function () {
    if (pickup.value) {
      var next = new Date(pickup.value + "T00:00");
      next.setDate(next.getDate() + 1);
      ret.min = dateText(next);
      if (ret.value && ret.value <= pickup.value) ret.value = dateText(next);
    }
    onChange();
  });
  ret.addEventListener("change", onChange);
}

// Cars page: show only the chosen type
var filterButtons = document.querySelectorAll(".filters button");
filterButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    var type = button.getAttribute("data-filter");
    filterButtons.forEach(function (b) { b.classList.remove("active"); });
    button.classList.add("active");
    document.querySelectorAll(".car").forEach(function (car) {
      var show = type === "all" || car.getAttribute("data-type") === type;
      car.classList.toggle("is-hidden", !show);
    });
  });
});

// Home page: quick estimate card
var quick = document.getElementById("quick-form");
if (quick) {
  var qCar = document.getElementById("q-car");
  var qPickup = document.getElementById("q-pickup");
  var qReturn = document.getElementById("q-return");
  var qTotal = document.getElementById("q-total");

  qPickup.value = addDays(1);
  qReturn.value = addDays(3);

  function updateQuick() {
    var rate = Number(qCar.options[qCar.selectedIndex].getAttribute("data-price"));
    var days = daysBetween(qPickup.value, qReturn.value) || 1;
    document.getElementById("q-rate").textContent = money(rate);
    document.getElementById("q-days").textContent = days;
    qTotal.innerHTML = money(rate * days) + "<small> / " + days + (days === 1 ? " day" : " days") + "</small>";
  }

  linkDates(qPickup, qReturn, updateQuick);
  qCar.addEventListener("change", updateQuick);
  updateQuick();
}

// Contact page: mark today in the opening hours
var todayBox = document.querySelector('.day[data-day="' + new Date().getDay() + '"]');
if (todayBox) todayBox.classList.add("today");

// Booking page
var form = document.getElementById("booking-form");
if (form) {
  var errorText = document.getElementById("error");
  var pickupInput = document.getElementById("pickup");
  var returnInput = document.getElementById("return");
  var radios = form.querySelectorAll('input[name="car"]');
  var sumImg = document.getElementById("sum-img");

  // Fill in what came from the cars page or the home page
  var params = new URLSearchParams(window.location.search);
  var chosen = params.get("car") || "Toyota Corolla";
  radios.forEach(function (r) { if (r.value === chosen) r.checked = true; });
  if (params.get("pickup") >= today) pickupInput.value = params.get("pickup");
  if (params.get("return") > pickupInput.value && pickupInput.value) returnInput.value = params.get("return");

  function selectedCar() {
    return form.querySelector('input[name="car"]:checked');
  }

  function updateSummary() {
    var car = selectedCar();
    var rate = car ? Number(car.getAttribute("data-price")) : 0;
    var days = daysBetween(pickupInput.value, returnInput.value);

    document.getElementById("sum-car").textContent = car ? car.value : "Choose a car";
    document.getElementById("sum-rate").textContent = money(rate);
    document.getElementById("sum-pickup").textContent = niceDate(pickupInput.value);
    document.getElementById("sum-return").textContent = niceDate(returnInput.value);
    document.getElementById("sum-total").innerHTML = days
      ? money(rate * days) + "<small> / " + days + (days === 1 ? " day" : " days") + "</small>"
      : money(rate) + "<small> / day</small>";

    if (car) {
      var src = "images/" + car.getAttribute("data-img");
      if (sumImg.getAttribute("src") !== src) {
        sumImg.style.opacity = 0;
        setTimeout(function () {
          sumImg.src = src;
          sumImg.alt = car.value;
          sumImg.style.opacity = 1;
        }, 200);
      }
    }
  }

  radios.forEach(function (r) { r.addEventListener("change", updateSummary); });
  linkDates(pickupInput, returnInput, updateSummary);
  updateSummary();

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var name = document.getElementById("name").value.trim();
    var phone = document.getElementById("phone").value.trim();
    var car = selectedCar();
    var pickup = pickupInput.value;
    var returnDate = returnInput.value;

    if (!car) {
      errorText.textContent = "Please choose a car.";
      return;
    }
    if (name === "") {
      errorText.textContent = "Please enter your name.";
      return;
    }
    if (!/^[0-9]{11}$/.test(phone)) {
      errorText.textContent = "Please enter an 11 digit contact number, for example 03001234567.";
      return;
    }
    if (pickup === "" || returnDate === "") {
      errorText.textContent = "Please choose both the pickup and return dates.";
      return;
    }
    if (pickup < today) {
      errorText.textContent = "The pickup date cannot be in the past.";
      return;
    }
    if (returnDate <= pickup) {
      errorText.textContent = "The return date must be after the pickup date.";
      return;
    }

    // Everything is fine, so swap the form for a thank you message
    errorText.textContent = "";
    form.classList.add("hidden");
    document.getElementById("success").classList.remove("hidden");
    document.getElementById("done-title").textContent = "Thank you, " + name;
    document.getElementById("done-text").innerHTML =
      "Your request for the " + escapeText(car.value) + " from " + niceDate(pickup) +
      " to " + niceDate(returnDate) + " has been sent. We will call you on " +
      escapeText(phone) + " to confirm it.";
  });
}
