/* Breakthrough Author Live — small page behaviours */

(function () {
  "use strict";

  /* ---- 1. Menu button (phones) ---- */
  var nav = document.getElementById("nav");
  var toggle = document.getElementById("navToggle");
  var menu = document.getElementById("navMenu");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.getAttribute("data-open") === "true";
      nav.setAttribute("data-open", open ? "false" : "true");
      toggle.setAttribute("aria-expanded", open ? "false" : "true");
      toggle.setAttribute("aria-label", open ? "Open menu" : "Close menu");
    });

    // Close the menu after tapping a link.
    if (menu) {
      menu.addEventListener("click", function (e) {
        if (e.target.tagName === "A") {
          nav.setAttribute("data-open", "false");
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    }
  }

  /* ---- 2. Video box (placeholder) ---- */
  var video = document.getElementById("video");

  if (video) {
    var play = function () {
      if (video.getAttribute("data-played") === "true") return;
      video.setAttribute("data-played", "true");
      var label = video.querySelector(".video__label");
      if (label) label.textContent = "The free training video will go here.";
    };

    video.addEventListener("click", play);
    video.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        play();
      }
    });
  }

  /* ---- 3. Sticky button at the bottom ---- */
  var bar = document.getElementById("stickybar");
  var join = document.getElementById("join");

  var updateBar = function () {
    if (!bar) return;

    var pastHero = window.scrollY > 620;
    var atPrice = false;

    if (join) {
      var box = join.getBoundingClientRect();
      atPrice = box.top < window.innerHeight * 0.75 && box.bottom > 0;
    }

    bar.setAttribute("data-show", pastHero && !atPrice ? "true" : "false");
  };

  window.addEventListener("scroll", updateBar, { passive: true });
  window.addEventListener("resize", updateBar);
  updateBar();

  /* ---- 4. Footer year ---- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
