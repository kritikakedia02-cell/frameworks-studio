/**
 * Runs in <head> before the first paint, so a saved dark theme never flashes white.
 * Installed on a phone, INHALT starts in mobile view until the person chooses otherwise.
 */
export const DISPLAY_SCRIPT = `(function(){var d=document.documentElement,g=function(k){try{return localStorage.getItem("inhalt-"+k)}catch(e){return null}};
d.dataset.theme=g("theme")==="ink"?"ink":"paper";
d.dataset.view=g("view")||(matchMedia("(display-mode: standalone) and (max-width: 767px)").matches?"app":"website");
if(self!==top)d.dataset.phone="";
addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.inhaltInstall=e});
if(d.dataset.theme==="ink")addEventListener("DOMContentLoaded",function(){var m=document.querySelector('meta[name="theme-color"]');if(m)m.content="#1b1815"})})()`;
